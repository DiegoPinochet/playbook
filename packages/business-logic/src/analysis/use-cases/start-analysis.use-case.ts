import { randomUUID } from "node:crypto";
import { analysisRepository, matchRepository } from "@playbook/file-system";
import { listTagsUseCase } from "../../clips/use-cases/list-tags.use-case";
import { inMatchOrder, type MatchContext } from "../../matches/match-context";
import { getPlatformSportUseCase } from "../../sports/use-cases/get-platform-sport.use-case";
import { getTeamUseCase } from "../../team/use-cases/get-team.use-case";
import {
  analysisStartInputSchema,
  type AnalysisJob,
  type AnalysisStartInput,
} from "../analysis-job.entity";
import {
  AGENT_SETTINGS,
  buildAnswerSchema,
  buildGuide,
  buildInstructions,
  splitParts,
} from "../job-files";
import { findActiveJob, jobDir } from "./job-store";

/** Writes the job folder except the frames, which need ffmpeg and are made by the main process. */
export function startAnalysisUseCase(
  ctx: MatchContext,
  input: AnalysisStartInput
): Promise<AnalysisJob> {
  return inMatchOrder(ctx, async () => {
    const { teams, tagIds, startSec, endSec } = analysisStartInputSchema.parse(input);
    if ((await getPlatformSportUseCase(ctx.platform)) !== "rugby") {
      throw new Error("Analysis only works for rugby");
    }
    if (await findActiveJob(ctx)) throw new Error("Finish the current analysis first");

    const tags = (await listTagsUseCase(ctx.platform)).filter((t) => tagIds.includes(t.id));
    const eventTags = tags.filter((t) => t.kind === "event");
    const detailTags = tags.filter((t) => t.kind === "detail");
    if (eventTags.length === 0) throw new Error("Pick at least one tag that marks a moment");

    const match = await matchRepository.getBySlug(ctx.platform, ctx.opponentSlug, ctx.matchSlug);
    if (!match) throw new Error("Match not found");
    await matchRepository.update(ctx.platform, ctx.opponentSlug, { ...match, teams });

    const job: AnalysisJob = {
      version: 1,
      id: randomUUID(),
      matchId: match.id,
      createdAt: new Date().toISOString(),
      status: "preparing",
      startSec,
      endSec,
      parts: splitParts(startSec, endSec),
      eventTags: eventTags.map((t) => t.id),
      detailTags: detailTags.map((t) => t.id),
      importedParts: [],
      dropped: 0,
      alreadyTagged: 0,
      framesBytes: 0,
    };
    const teamNotes = (await getTeamUseCase(ctx.platform))?.notes ?? "";
    const dir = jobDir(ctx, job.id);
    await analysisRepository.writeFiles(dir, {
      "INSTRUCTIONS.md": buildInstructions(job.parts),
      "GUIDE.md": buildGuide({ teams, eventTags, detailTags, teamNotes }),
      "answer.schema.json": toJson(buildAnswerSchema([...job.eventTags, ...job.detailTags])),
      ".claude/settings.json": toJson(AGENT_SETTINGS),
    });
    await analysisRepository.saveJob(dir, job);
    return job;
  });
}

function toJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
