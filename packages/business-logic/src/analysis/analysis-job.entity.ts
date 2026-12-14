import { z } from "zod";
import { matchTeamsSchema } from "../matches/match.entity";

export const PART_SEC = 180;
export const SHEET_SEC = 18;

export const analysisPartSchema = z.object({
  part: z.number().int().positive(),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  sheets: z.number().int().positive(),
});

export type AnalysisPart = z.infer<typeof analysisPartSchema>;

export const analysisJobSchema = z.object({
  version: z.literal(1),
  id: z.string().uuid(),
  matchId: z.string().uuid(),
  createdAt: z.string().datetime(),
  /** "preparing" until every frame sheet exists, "open" until the user finishes it. */
  status: z.enum(["preparing", "open", "finished"]),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  parts: z.array(analysisPartSchema).min(1),
  eventTags: z.array(z.string()).min(1),
  detailTags: z.array(z.string()),
  importedParts: z.array(z.number().int()).default([]),
  dropped: z.number().int().default(0),
  alreadyTagged: z.number().int().default(0),
  framesBytes: z.number().default(0),
});

export type AnalysisJob = z.infer<typeof analysisJobSchema>;

export const analysisStartInputSchema = z
  .object({
    teams: matchTeamsSchema,
    tagIds: z.array(z.string()),
    startSec: z.number().nonnegative(),
    endSec: z.number().positive(),
  })
  .refine((i) => i.endSec - i.startSec >= 2, "The end must be after the start");

export type AnalysisStartInput = z.infer<typeof analysisStartInputSchema>;

/**
 * What analyzing this many parts takes, measured with Claude Code on two full-match runs.
 * The percentages are of a 5-hour limit on Claude Max 5x. Playbook can't see the user's own plan.
 */
export function estimateUsage(parts: number): {
  tokens: number;
  minutes: number;
  lowPercent: number;
  highPercent: number;
} {
  return {
    tokens: parts * 50_000,
    minutes: Math.ceil(parts / 3),
    lowPercent: Math.ceil(parts * 0.6),
    highPercent: Math.ceil(parts * 1.05),
  };
}
