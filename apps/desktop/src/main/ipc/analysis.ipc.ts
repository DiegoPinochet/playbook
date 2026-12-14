import { join } from "node:path";
import { shell } from "electron";
import {
  discardAnalysisUseCase,
  finishAnalysisUseCase,
  jobDir,
  openAnalysisUseCase,
  partName,
  requireActiveJob,
  retryPartUseCase,
  startAnalysisUseCase,
  syncAnalysisUseCase,
  type AnalysisJob,
  type AnalysisStartInput,
  type MatchContext,
} from "@playbook/business-logic";
import { matchRepository, paths } from "@playbook/file-system";
import type { AnalysisState, OpenAgentResult } from "../../preload/api";
import { isClaudeCodeReady, openClaudeCode } from "../agents/open-agent";
import { makeSheets } from "../ffmpeg/frame-sheets";
import { ffmpegBinary, frameFont } from "../ffmpeg/runner";
import { handle } from "./_helpers";

type Preparation = { controller: AbortController; partsPrepared: number; done: Promise<void> };

/** Jobs whose frames this process is making, by job id. */
const preparations = new Map<string, Preparation>();
/** Why preparing a match failed, by match folder, until the renderer has been told. */
const failures = new Map<string, string>();

const matchDir = (ctx: MatchContext) =>
  paths.matchDir(ctx.platform, ctx.opponentSlug, ctx.matchSlug);

async function makeFrames(
  ctx: MatchContext,
  job: AnalysisJob,
  preparation: Preparation
): Promise<void> {
  const match = await matchRepository.getBySlug(ctx.platform, ctx.opponentSlug, ctx.matchSlug);
  if (!match) throw new Error("Match not found");
  for (const part of job.parts) {
    await makeSheets({
      ffmpegPath: ffmpegBinary(),
      fontPath: frameFont(),
      videoPath: join(matchDir(ctx), match.videoFileName),
      outDir: join(jobDir(ctx, job.id), "frames", partName(part.part)),
      part,
      signal: preparation.controller.signal,
    });
    preparation.partsPrepared += 1;
  }
  preparation.controller.signal.throwIfAborted();
  await openAnalysisUseCase(ctx, job.id);
}

/** Makes the frames in the background. The job is deleted if that fails or is cancelled. */
function prepare(ctx: MatchContext, job: AnalysisJob): void {
  const preparation: Preparation = {
    controller: new AbortController(),
    partsPrepared: 0,
    done: Promise.resolve(),
  };
  preparations.set(job.id, preparation);
  preparation.done = makeFrames(ctx, job, preparation)
    .catch(async (err: unknown) => {
      if (!preparation.controller.signal.aborted) {
        console.error("[analysis] preparing frames", err);
        failures.set(matchDir(ctx), err instanceof Error ? err.message : String(err));
      }
      await discardAnalysisUseCase(ctx, job.id);
    })
    .catch((err: unknown) => console.error("[analysis] discarding job", err))
    .finally(() => preparations.delete(job.id));
}

async function readState(ctx: MatchContext): Promise<AnalysisState> {
  let status = await syncAnalysisUseCase(ctx);
  // Nobody is preparing this job, so the app was closed midway. Its frames are incomplete.
  if (status.job?.status === "preparing" && !preparations.has(status.job.id)) {
    await discardAnalysisUseCase(ctx, status.job.id);
    status = await syncAnalysisUseCase(ctx);
  }
  const key = matchDir(ctx);
  const error = failures.get(key) ?? null;
  failures.delete(key);
  const { job } = status;
  return {
    ...status,
    folder: job ? jobDir(ctx, job.id) : null,
    partsPrepared: job ? (preparations.get(job.id)?.partsPrepared ?? job.parts.length) : 0,
    error,
  };
}

export function registerAnalysisHandlers(): void {
  handle<[MatchContext, AnalysisStartInput], AnalysisJob>(
    "analysis.start",
    async (_e, ctx, input) => {
      const job = await startAnalysisUseCase(ctx, input);
      prepare(ctx, job);
      return job;
    }
  );

  handle<[MatchContext, string], void>("analysis.cancel", async (_e, _ctx, jobId) => {
    const preparation = preparations.get(jobId);
    preparation?.controller.abort();
    await preparation?.done;
  });

  handle<[MatchContext], AnalysisState>("analysis.status", (_e, ctx) => readState(ctx));

  handle<[], boolean>("analysis.claudeCodeReady", async () => isClaudeCodeReady());

  handle<[MatchContext, string], OpenAgentResult>(
    "analysis.openClaudeCode",
    async (_e, ctx, jobId) => {
      await requireActiveJob(ctx, jobId);
      return openClaudeCode(jobDir(ctx, jobId));
    }
  );

  handle<[MatchContext, string], void>("analysis.showFolder", async (_e, ctx, jobId) => {
    await requireActiveJob(ctx, jobId);
    const error = await shell.openPath(jobDir(ctx, jobId));
    if (error) throw new Error(error);
  });

  handle<[MatchContext, string, number], void>("analysis.retryPart", (_e, ctx, jobId, part) =>
    retryPartUseCase(ctx, jobId, part)
  );

  handle<[MatchContext, string], void>("analysis.finish", (_e, ctx, jobId) =>
    finishAnalysisUseCase(ctx, jobId)
  );
}
