import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createCustomTagUseCase } from "./create-custom-tag.use-case";
import { listTagsUseCase } from "./list-tags.use-case";
import { updateTagGuideUseCase } from "./update-tag-guide.use-case";

let platform: string;

const write = (name: string, data: unknown) =>
  writeFile(join(platform, name), JSON.stringify(data));
const read = async (name: string) => JSON.parse(await readFile(join(platform, name), "utf8"));
const tag = async (id: string) => (await listTagsUseCase(platform)).find((t) => t.id === id);
const leftover = (id: string) => ({
  id,
  label: id,
  color: "#ef4444",
  isDefault: true,
  createdAt: "2026-05-23T17:06:37.342Z",
});

beforeEach(async () => {
  platform = await mkdtemp(join(tmpdir(), "playbook-"));
  await write("platform.json", { sport: "rugby" });
});

afterEach(() => rm(platform, { recursive: true, force: true }));

it("gives built-in tags their default description and kind", async () => {
  expect(await tag("lineout")).toMatchObject({
    kind: "event",
    description:
      "From just before the throw until the ball leaves the lineout or the maul that follows ends.",
  });
  expect((await tag("attack"))!.kind).toBe("detail");
});

it("saves a changed description, and clearing it restores the default", async () => {
  await updateTagGuideUseCase(platform, { tagId: "lineout", description: "  Mine  " });
  expect((await tag("lineout"))!.description).toBe("Mine");
  const reset = await updateTagGuideUseCase(platform, { tagId: "lineout", description: " " });
  expect(reset.description).toBe(reset.defaultDescription);
  expect(await read("tag-guides.json")).toEqual({});
});

it("lets a custom tag mark a moment, but not a built-in one change kind", async () => {
  await createCustomTagUseCase(platform, { label: "Maul" });
  expect((await tag("maul"))!.kind).toBe("detail");
  await updateTagGuideUseCase(platform, { tagId: "maul", kind: "event" });
  expect((await tag("maul"))!.kind).toBe("event");
  await expect(updateTagGuideUseCase(platform, { tagId: "attack", kind: "event" })).rejects.toThrow(
    "built-in"
  );
});

it("rejects unknown tags and descriptions over 500 characters", async () => {
  await expect(
    updateTagGuideUseCase(platform, { tagId: "nope", description: "x" })
  ).rejects.toThrow();
  await expect(
    updateTagGuideUseCase(platform, { tagId: "try", description: "x".repeat(501) })
  ).rejects.toThrow();
});

it("hides leftovers that claim to be built-in, without touching the file", async () => {
  const stored = [leftover("attack"), leftover("defense")];
  await write("tags.json", stored);
  const ids = (await listTagsUseCase(platform)).map((t) => t.id);
  expect(ids).not.toContain("defense");
  expect(ids.filter((id) => id === "attack")).toHaveLength(1);
  expect(await read("tags.json")).toEqual(stored);
});

it("stores no derived fields for a custom tag", async () => {
  await createCustomTagUseCase(platform, { label: "Maul" });
  const [saved] = await read("tags.json");
  expect(Object.keys(saved).sort()).toEqual([
    "color",
    "createdAt",
    "group",
    "id",
    "isDefault",
    "label",
  ]);
});

it("ignores a broken entry in tag-guides.json", async () => {
  await write("tag-guides.json", { lineout: 5, try: { description: "Mine" } });
  const lineout = (await tag("lineout"))!;
  expect(lineout.description).toBe(lineout.defaultDescription);
  expect((await tag("try"))!.description).toBe("Mine");
});

it("still lists tags when tag-guides.json is damaged, and won't overwrite it", async () => {
  await writeFile(join(platform, "tag-guides.json"), '{"lineout": {');
  expect((await tag("lineout"))!.description).not.toBe("");
  await expect(
    updateTagGuideUseCase(platform, { tagId: "lineout", description: "x" })
  ).rejects.toThrow();
});

it("lets the user create a tag whose name an old leftover holds", async () => {
  await write("tags.json", [leftover("defense")]);
  await createCustomTagUseCase(platform, { label: "Defense" });
  expect((await tag("defense"))!.isDefault).toBe(false);
});
