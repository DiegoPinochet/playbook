import { z } from "zod";

/** "event" tags mark a moment; "detail" tags describe one and never stand alone. */
export const tagKindSchema = z.enum(["event", "detail"]);
export type TagKind = z.infer<typeof tagKindSchema>;

export const DEFAULT_CUSTOM_TAG_KIND: TagKind = "detail";

export const TAG_DESCRIPTION_MAX = 500;

/** The user's changes to one tag, keyed by tag id in tag-guides.json. */
export const tagGuideSchema = z.object({
  description: z.string().trim().max(TAG_DESCRIPTION_MAX).optional(),
  kind: tagKindSchema.optional(),
});

export type TagGuide = z.infer<typeof tagGuideSchema>;

export type UpdateTagGuideInput = TagGuide & { tagId: string };
