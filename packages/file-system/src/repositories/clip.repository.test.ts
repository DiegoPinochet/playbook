import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { clipRepository } from "./clip.repository";

let platform: string;

beforeEach(async () => {
  platform = await mkdtemp(join(tmpdir(), "playbook-"));
});

afterEach(() => rm(platform, { recursive: true, force: true }));

it("lists clips and ignores the tracking files next to them", async () => {
  const dir = join(platform, "or", "m1", "clips");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "a.json"), JSON.stringify({ id: "a" }));
  await writeFile(join(dir, "a.tracking.json"), JSON.stringify({ frames: [] }));

  const clips = await clipRepository.list(platform, "or", "m1");

  expect(clips.map((c) => c.id)).toEqual(["a"]);
});
