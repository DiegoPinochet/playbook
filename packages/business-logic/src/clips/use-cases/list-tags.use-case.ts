import { tagGuideRepository, tagRepository } from "@playbook/file-system";
import type { TagEntity } from "../tag.entity";
import { DEFAULT_TAG_GROUP, tagGroupSchema } from "../tag-group";
import { DEFAULT_CUSTOM_TAG_KIND, tagGuideSchema } from "../tag-guide.entity";
import { getPlatformSportUseCase } from "../../sports/use-cases/get-platform-sport.use-case";
import { SPORT_PRESETS } from "../../sports/presets";

const PRESET_CREATED_AT = new Date(0).toISOString();

/** Tolerates records written before groups existed, and hand-edited junk in tags.json. */
const storedGroupSchema = tagGroupSchema.catch(DEFAULT_TAG_GROUP);

export async function listTagsUseCase(platformFolder: string): Promise<TagEntity[]> {
  const sport = await getPlatformSportUseCase(platformFolder);
  if (!sport) return [];

  const presets: TagEntity[] = SPORT_PRESETS[sport].tags.map((t) => ({
    id: t.id,
    label: t.label,
    color: t.color,
    group: t.group,
    kind: t.kind ?? (t.group === "team" ? "detail" : "event"),
    description: t.description ?? "",
    defaultDescription: t.description ?? "",
    isDefault: true,
    createdAt: PRESET_CREATED_AT,
  }));

  const presetIds = new Set(presets.map((t) => t.id));
  const [customs, guides] = await Promise.all([
    tagRepository.list(platformFolder),
    // Without its guides a tag still works, so a damaged file must not hide every tag and clip.
    tagGuideRepository.read(platformFolder).catch((err: unknown) => {
      console.warn("Skipping unreadable tag guides", err);
      return {} as Record<string, unknown>;
    }),
  ]);
  const visibleCustoms: TagEntity[] = customs
    // Custom tags are never stored as default. Ones that are were left by an old version.
    .filter((c) => !presetIds.has(c.id) && !c.isDefault)
    .map((c) => ({
      ...c,
      group: storedGroupSchema.parse(c.group),
      kind: DEFAULT_CUSTOM_TAG_KIND,
      description: "",
      defaultDescription: "",
    }));

  return [...presets, ...visibleCustoms].map((tag) => {
    const guide = tagGuideSchema.safeParse(guides[tag.id]).data;
    return {
      ...tag,
      description: guide?.description || tag.defaultDescription,
      kind: tag.isDefault ? tag.kind : (guide?.kind ?? tag.kind),
    };
  });
}
