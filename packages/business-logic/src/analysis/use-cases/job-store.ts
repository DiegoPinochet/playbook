import { analysisRepository, paths } from "@playbook/file-system";
import type { MatchContext } from "../../matches/match-context";
import { analysisJobSchema, type AnalysisJob } from "../analysis-job.entity";

export function jobDir(ctx: MatchContext, jobId: string): string {
  return paths.analysisJobDir(ctx.platform, ctx.opponentSlug, ctx.matchSlug, jobId);
}

/** The job still being prepared or worked on, if any. */
export async function findActiveJob(ctx: MatchContext): Promise<AnalysisJob | null> {
  const stored = await analysisRepository.listJobs(ctx.platform, ctx.opponentSlug, ctx.matchSlug);
  return (
    stored
      .flatMap((record) => analysisJobSchema.safeParse(record).data ?? [])
      .find((job) => job.status !== "finished") ?? null
  );
}

/** Ids come from the renderer and become a path, so only a job that exists is accepted. */
export async function requireActiveJob(ctx: MatchContext, jobId: string): Promise<AnalysisJob> {
  const job = await findActiveJob(ctx);
  if (!job || job.id !== jobId) throw new Error("Analysis not found");
  return job;
}
