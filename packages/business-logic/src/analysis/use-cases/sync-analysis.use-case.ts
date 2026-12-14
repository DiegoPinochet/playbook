import { randomUUID } from "node:crypto";
import { analysisRepository, suggestionRepository } from "@playbook/file-system";
import { listClipsUseCase } from "../../clips/use-cases/list-clips.use-case";
import { inMatchOrder, type MatchContext } from "../../matches/match-context";
import type { SuggestionEntity } from "../../suggestions/suggestion.entity";
import { listSuggestionsUseCase } from "../../suggestions/use-cases/list-suggestions.use-case";
import { runsFor, type AnalysisJob } from "../analysis-job.entity";
import { cleanAnswer, reconcile, type FoundEvent } from "../answers";
import { partName } from "../job-files";
import { findActiveJob, jobDir } from "./job-store";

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
    let job = await findActiveJob(ctx);
    const unreadableParts: number[] = [];
    let lastAnswerAt: Date | null = null;

    if (job?.status === "open") {
      const dir = jobDir(ctx, job.id);
      const found: FoundEvent[] = [];
      const readParts: number[] = [];
      let dropped = 0;

      for (const { part } of job.parts) {
        const answer = await analysisRepository.readAnswer(dir, partName(part));
        if (!answer) continue;
        if (!lastAnswerAt || answer.modifiedAt > lastAnswerAt) lastAnswerAt = answer.modifiedAt;
        if (job.importedParts.includes(part)) continue;
        try {
          const result = cleanAnswer(JSON.parse(answer.text), job);
          found.push(...result.events);
          dropped += result.dropped;
          readParts.push(part);
        } catch {
          if (now.getTime() - answer.modifiedAt.getTime() > SETTLE_MS) unreadableParts.push(part);
        }
      }

      if (readParts.length > 0) {
        // Suggestions first: if the app dies in between, importing again finds them and adds none.
        const alreadyTagged = await addSuggestions(ctx, job, found, now);
        job = {
          ...job,
          importedParts: [...job.importedParts, ...readParts].sort((a, b) => a - b),
          dropped: job.dropped + dropped,
          alreadyTagged: job.alreadyTagged + alreadyTagged,
        };
        await analysisRepository.saveJob(dir, job);
      }
    }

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
    [...clips, ...suggestions.filter((s) => s.status !== "pending")],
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
