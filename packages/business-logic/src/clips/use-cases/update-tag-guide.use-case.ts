import { tagGuideRepository } from "@playbook/file-system";
import type { TagEntity } from "../tag.entity";
import {
  DEFAULT_CUSTOM_TAG_KIND,
  tagGuideSchema,
  type TagGuide,
  type UpdateTagGuideInput,
} from "../tag-guide.entity";
import { listTagsUseCase } from "./list-tags.use-case";

/** Saves only what differs from the defaults, so a blank description restores the default. */
export async function updateTagGuideUseCase(
  platformFolder: string,
  { tagId, ...changes }: UpdateTagGuideInput
): Promise<TagEntity> {
  const tag = (await listTagsUseCase(platformFolder)).find((t) => t.id === tagId);
  if (!tag) throw new Error(`Tag "${tagId}" not found`);

  const parsed = tagGuideSchema.parse(changes);
  if (tag.isDefault && parsed.kind && parsed.kind !== tag.kind) {
    throw new Error("The kind of a built-in tag can't be changed");
  }

  const description = (parsed.description ?? tag.description) || tag.defaultDescription;
  const kind = parsed.kind ?? tag.kind;

  const guide: TagGuide = {};
  if (description !== tag.defaultDescription) guide.description = description;
  if (!tag.isDefault && kind !== DEFAULT_CUSTOM_TAG_KIND) guide.kind = kind;

  const guides = await tagGuideRepository.read(platformFolder);
  if (Object.keys(guide).length > 0) guides[tagId] = guide;
  else delete guides[tagId];
  await tagGuideRepository.write(platformFolder, guides);

  return { ...tag, description, kind };
}
