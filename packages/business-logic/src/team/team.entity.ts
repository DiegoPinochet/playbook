import { z } from "zod";

export const TEAM_NOTES_MAX = 1000;

export const teamSchema = z.object({
  name: z.string().trim().min(1, "Team name is required").max(80),
  /** Other names the team goes by in match titles or on scoreboards. */
  shortNames: z
    .array(z.string().trim().max(200))
    .default([])
    .transform((names) => {
      const seen = new Set<string>();
      return names.filter((name) => {
        const key = name.toLowerCase();
        if (!name || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }),
  /** Free text, because one colour can't describe hoops. */
  shirt: z.string().trim().max(80).default(""),
  notes: z.string().trim().max(TEAM_NOTES_MAX).default(""),
});

export type TeamEntity = z.infer<typeof teamSchema>;
