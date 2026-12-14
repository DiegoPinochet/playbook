import { z } from "zod";
import { DEFAULT_TAG_GROUP, tagGroupSchema } from "./tag-group";
import type { TagKind } from "./tag-guide.entity";

/** A tag as stored in tags.json. */
export const tagSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  group: tagGroupSchema.default(DEFAULT_TAG_GROUP),
  isDefault: z.boolean(),
  createdAt: z.string().datetime(),
});

/** A stored or preset tag together with its guide. */
export type TagEntity = z.infer<typeof tagSchema> & {
  kind: TagKind;
  description: string;
  /** What clearing the description goes back to. Blank for custom tags. */
  defaultDescription: string;
};
