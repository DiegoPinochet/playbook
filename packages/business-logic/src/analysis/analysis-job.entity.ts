import { z } from "zod";
import { matchTeamsSchema } from "../matches/match.entity";

export const PART_SEC = 180;
export const SHEET_SEC = 18;
/** How many parts one agent session handles before its memory gets expensive to carry. */
export const PARTS_PER_SESSION = 10;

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

/** Sessions still needed to answer this many parts. */
export function runsFor(parts: number): number {
  return Math.ceil(parts / PARTS_PER_SESSION);
}
