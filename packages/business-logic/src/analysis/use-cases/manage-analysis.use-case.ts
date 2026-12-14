import { analysisRepository, suggestionRepository } from "@playbook/file-system";
import { inMatchOrder, type MatchContext } from "../../matches/match-context";
import { listSuggestionsUseCase } from "../../suggestions/use-cases/list-suggestions.use-case";
import { partName } from "../job-files";
import { jobDir, requireActiveJob } from "./job-store";

/**
 * Marks a job ready for the agent once its frames exist. Pending suggestions in its range are
 * replaced only now, so a job that fails while preparing doesn't cost the user any.
 */
export function openAnalysisUseCase(ctx: MatchContext, jobId: string): Promise<void> {
  return inMatchOrder(ctx, async () => {
    const job = await requireActiveJob(ctx, jobId);
    for (const s of await listSuggestionsUseCase(ctx)) {
      const inRange = s.startSec < job.endSec && s.endSec > job.startSec;
      if (s.status === "pending" && inRange) {
        await suggestionRepository.remove(ctx.platform, ctx.opponentSlug, ctx.matchSlug, s.id);
      }
    }
    const dir = jobDir(ctx, jobId);
    const framesBytes = await analysisRepository.framesBytes(dir);
    await analysisRepository.saveJob(dir, { ...job, status: "open", framesBytes });
  });
}

/** Deletes a job that never got ready. */
export function discardAnalysisUseCase(ctx: MatchContext, jobId: string): Promise<void> {
  return inMatchOrder(ctx, async () => {
    await requireActiveJob(ctx, jobId);
    await analysisRepository.removeJob(jobDir(ctx, jobId));
  });
}

/** Deletes an unreadable answer, so the agent does that part again. */
export function retryPartUseCase(ctx: MatchContext, jobId: string, part: number): Promise<void> {
  return inMatchOrder(ctx, async () => {
    const job = await requireActiveJob(ctx, jobId);
    if (!job.parts.some((p) => p.part === part)) throw new Error("Part not found");
    await analysisRepository.removeAnswer(jobDir(ctx, jobId), partName(part));
  });
}

/** Ends a job. Suggestions and the small text files stay; the frames go. */
export function finishAnalysisUseCase(ctx: MatchContext, jobId: string): Promise<void> {
  return inMatchOrder(ctx, async () => {
    const job = await requireActiveJob(ctx, jobId);
    const dir = jobDir(ctx, jobId);
    await analysisRepository.saveJob(dir, { ...job, status: "finished", framesBytes: 0 });
    await analysisRepository.removeFrames(dir);
  });
}
