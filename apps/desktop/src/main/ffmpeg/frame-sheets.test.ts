import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import ffmpegPath from "ffmpeg-static";
import { afterAll, beforeAll, expect, it } from "vitest";
import { makeSheets } from "./frame-sheets";

const fontPath = resolve(__dirname, "../../../resources/fonts/DejaVuSansMono.ttf");

let dir: string;
let videoPath: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "Año 1 d'or 100% "));
  videoPath = join(dir, "video.mp4");
  execFileSync(ffmpegPath!, [
    ...["-v", "error", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=10:duration=60"],
    ...["-pix_fmt", "yuv420p", videoPath],
  ]);
});

afterAll(() => rm(dir, { recursive: true, force: true }));

const run = (name: string, startSec: number, endSec: number, sheets: number, extra = {}) =>
  makeSheets({
    ffmpegPath: ffmpegPath!,
    fontPath,
    videoPath,
    outDir: join(dir, name),
    part: { part: 1, startSec, endSec, sheets },
    signal: new AbortController().signal,
    ...extra,
  });

it.each([
  [20, 2],
  [36, 2],
  [18.5, 2],
  [19, 2],
  [2, 1],
])("makes the promised sheets for %d seconds", async (length, sheets) => {
  await run(`len-${length}`, 10, 10 + length, sheets);
  const files = (await readdir(join(dir, `len-${length}`))).sort();
  expect(files).toEqual(["sheet-01.jpg", "sheet-02.jpg"].slice(0, sheets));
});

it("makes sheets of 3 frames of 800 pixels across", async () => {
  await run("width", 0, 18, 1);
  let info = "";
  try {
    execFileSync(ffmpegPath!, ["-i", join(dir, "width", "sheet-01.jpg")], { stdio: "pipe" });
  } catch (err) {
    info = String((err as { stderr: Buffer }).stderr);
  }
  expect(info).toContain("2400x1350");
});

it("fails for a missing video or a range past its end", async () => {
  await expect(run("none", 0, 18, 1, { videoPath: join(dir, "nope.mp4") })).rejects.toThrow();
  await expect(run("past", 100, 118, 1)).rejects.toThrow();
});

it("stops when cancelled", async () => {
  const controller = new AbortController();
  const running = run("cancelled", 0, 60, 4, { signal: controller.signal });
  controller.abort();
  await expect(running).rejects.toThrow();
});
