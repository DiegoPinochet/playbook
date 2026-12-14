import { z } from "zod";

export const suggestionSchema = z.object({
  /** Version 1 belongs to the player-tracking branch and is ignored. */
  version: z.literal(2),
  id: z.string().uuid(),
  matchId: z.string().uuid(),
  jobId: z.string().uuid(),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  foundStartSec: z.number().nonnegative(),
  foundEndSec: z.number().positive(),
  tagIds: z.array(z.string()).min(1),
  playerNumbers: z.array(z.number().int().min(1).max(99)),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  status: z.enum(["pending", "accepted", "dismissed"]),
  acceptedClipId: z.string().uuid().optional(),
  createdAt: z.string().datetime(),
});

export type SuggestionEntity = z.infer<typeof suggestionSchema>;
