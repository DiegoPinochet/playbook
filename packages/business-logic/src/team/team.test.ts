import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { setPlatformSportUseCase } from "../sports/use-cases/set-platform-sport.use-case";
import { getTeamUseCase } from "./use-cases/get-team.use-case";
import { saveTeamUseCase } from "./use-cases/save-team.use-case";

const team = { name: " Old Club ", shortNames: ["OC", " ", "oc "], shirt: "navy", notes: "" };

let platform: string;

beforeEach(async () => {
  platform = await mkdtemp(join(tmpdir(), "playbook-"));
  await setPlatformSportUseCase(platform, "rugby");
});

afterEach(() => rm(platform, { recursive: true, force: true }));

it("returns null before a team is saved", async () => {
  expect(await getTeamUseCase(platform)).toBeNull();
});

it("saves trimmed values without blank or repeated short names", async () => {
  await saveTeamUseCase(platform, team);
  expect(await getTeamUseCase(platform)).toEqual({
    name: "Old Club",
    shortNames: ["OC"],
    shirt: "navy",
    notes: "",
  });
});

it("needs a name and limits the notes", async () => {
  await expect(saveTeamUseCase(platform, { ...team, name: " " })).rejects.toThrow();
  await expect(saveTeamUseCase(platform, { ...team, notes: "x".repeat(1001) })).rejects.toThrow();
});

it("survives a change of sport", async () => {
  await saveTeamUseCase(platform, team);
  await setPlatformSportUseCase(platform, "football");
  expect((await getTeamUseCase(platform))!.name).toBe("Old Club");
});

it("treats an unusable team file as no team, so it can be filled in again", async () => {
  await writeFile(join(platform, "team.json"), '{"notes":"no name"}');
  expect(await getTeamUseCase(platform)).toBeNull();
});
