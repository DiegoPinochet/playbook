import { randomUUID } from "node:crypto";
import { analysisRepository, suggestionRepository } from "@playbook/file-system";
import { listClipsUseCase } from "../../clips/use-cases/list-clips.use-case";
import { inMatchOrder, type MatchContext } from "../../matches/match-context";
import type { SuggestionEntity } from "../../suggestions/suggestion.entity";
import { listSuggestionsUseCase } from "../../suggestions/use-cases/list-suggestions.use-case";
import { runsFor, type AnalysisJob } from "../analysis-job.entity";
import { cleanAnswer, reconcile, type FoundEvent } from "../answers";
import { partName } from "../job-files";
import { findActiveJob, jobDir, requireActiveJob } from "./job-store";

/** A file younger than this may still be being written, so a parse error isn't reported yet. */
const SETTLE_MS = 30_000;

export type AnalysisStatus = {
  job: AnalysisJob | null;
  partsAnswered: number;
  unreadableParts: number[];
  runsLeft: number;
  lastAnswerAt: string | null;
  suggestions: SuggestionEntity[];
};

/** Imports any new answers as suggestions, then reports where the match stands. */
export function syncAnalysisUseCase(ctx: MatchContext, now = new Date()): Promise<AnalysisStatus> {
  return inMatchOrder(ctx, async () => {
    const active = await findActiveJob(ctx);
    const { job, unreadableParts, lastAnswerAt } =
      active?.status === "open"
        ? await importAnswers(ctx, active, now)
        : { job: active, unreadableParts: [], lastAnswerAt: null };

    return {
      job,
      partsAnswered: job?.importedParts.length ?? 0,
      unreadableParts,
      runsLeft: job ? runsFor(job.parts.length - job.importedParts.length) : 0,
      lastAnswerAt: lastAnswerAt?.toISOString() ?? null,
      suggestions: await listSuggestionsUseCase(ctx),
    };
  });
}

/** Ends a job, keeping everything the agent found. The frames go; the small text files stay. */
export function finishAnalysisUseCase(ctx: MatchContext, jobId: string): Promise<void> {
  return inMatchOrder(ctx, async () => {
    const active = await requireActiveJob(ctx, jobId);
    const { job } = await importAnswers(ctx, active, new Date());
    const dir = jobDir(ctx, jobId);
    // Frames first: if one can't be deleted, the job stays open and the user can try again.
    await analysisRepository.removeFrames(dir);
    await analysisRepository.saveJob(dir, { ...job, status: "finished", framesBytes: 0 });
  });
}

async function importAnswers(
  ctx: MatchContext,
  job: AnalysisJob,
  now: Date
): Promise<{ job: AnalysisJob; unreadableParts: number[]; lastAnswerAt: Date | null }> {
  const dir = jobDir(ctx, job.id);
  const found: FoundEvent[] = [];
  const readParts: number[] = [];
  const unreadableParts: number[] = [];
  let lastAnswerAt: Date | null = null;
  let dropped = 0;

  for (const { part } of job.parts) {
    let modifiedAt: Date | null = null;
    try {
      const answer = await analysisRepository.readAnswer(dir, partName(part));
      if (!answer) continue;
      modifiedAt = answer.modifiedAt;
      if (!lastAnswerAt || modifiedAt > lastAnswerAt) lastAnswerAt = modifiedAt;
      if (job.importedParts.includes(part)) continue;
      const result = cleanAnswer(JSON.parse(answer.text), job);
      found.push(...result.events);
      dropped += result.dropped;
      readParts.push(part);
    } catch {
      const age = modifiedAt ? now.getTime() - modifiedAt.getTime() : Infinity;
      if (age > SETTLE_MS) unreadableParts.push(part);
    }
  }
  if (readParts.length === 0) return { job, unreadableParts, lastAnswerAt };

  // Suggestions first: if the app dies in between, importing again finds them and adds none.
  const alreadyTagged = await addSuggestions(ctx, job, found, now);
  const updated: AnalysisJob = {
    ...job,
    importedParts: [...job.importedParts, ...readParts].sort((a, b) => a - b),
    dropped: job.dropped + dropped,
    alreadyTagged: job.alreadyTagged + alreadyTagged,
  };
  await analysisRepository.saveJob(dir, updated);
  return { job: updated, unreadableParts, lastAnswerAt };
}

async function addSuggestions(
  ctx: MatchContext,
  job: AnalysisJob,
  found: FoundEvent[],
  now: Date
): Promise<number> {
  const [clips, suggestions] = await Promise.all([
    listClipsUseCase(ctx.platform, ctx.opponentSlug, ctx.matchSlug),
    listSuggestionsUseCase(ctx),
  ]);
  const { create, removeIds, alreadyTagged } = reconcile(
    found,
    suggestions.filter((s) => s.status === "pending"),
    [
      // A clip made from a suggestion is already covered by it, with more exact times.
      ...clips.filter((c) => !suggestions.some((s) => s.acceptedClipId === c.id)),
      ...suggestions.filter((s) => s.status !== "pending"),
    ],
    job.eventTags
  );
  for (const event of create) {
    const suggestion: SuggestionEntity = {
      ...event,
      version: 2,
      id: randomUUID(),
      matchId: job.matchId,
      jobId: job.id,
      status: "pending",
      createdAt: now.toISOString(),
    };
    await suggestionRepository.save(ctx.platform, ctx.opponentSlug, ctx.matchSlug, suggestion);
  }
  for (const id of removeIds) {
    await suggestionRepository.remove(ctx.platform, ctx.opponentSlug, ctx.matchSlug, id);
  }
  return alreadyTagged;
}
