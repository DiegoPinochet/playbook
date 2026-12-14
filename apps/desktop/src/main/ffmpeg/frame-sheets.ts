import { spawn } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { AnalysisPart } from "@playbook/business-logic";

/**
 * Turns one part of a match into sheets of 3x3 frames, one frame every 2 seconds, each with its
 * time in the video printed on it.
 */
export async function makeSheets(opts: {
  ffmpegPath: string;
  fontPath: string;
  videoPath: string;
  outDir: string;
  part: AnalysisPart;
  signal: AbortSignal;
}): Promise<void> {
  const { startSec, endSec, sheets } = opts.part;
  const filter = [
    "scale=800:-1",
    `drawtext=fontfile=${basename(opts.fontPath)}:text='%{pts\\:hms\\:${startSec}}'` +
      ":x=w-tw-8:y=h-th-8:fontsize=26:fontcolor=yellow:box=1:boxcolor=black",
    // Repeats the last frame so a part that ends mid-sheet still fills its last sheet.
    "tpad=stop_mode=clone:stop_duration=18",
    "fps=0.5",
    "tile=3x3",
  ].join(",");

  await mkdir(opts.outDir, { recursive: true });
  await run(
    opts.ffmpegPath,
    [
      ...["-nostdin", "-v", "error", "-ss", String(startSec), "-t", String(endSec - startSec)],
      ...["-i", opts.videoPath, "-vf", filter, "-frames:v", String(sheets), "-q:v", "4"],
      // "%" starts a number pattern in ffmpeg's output name, so one in the path is doubled.
      ...["-y", join(opts.outDir.replaceAll("%", "%%"), "sheet-%02d.jpg")],
    ],
    // Running next to the font lets the filter name it without escaping a full Windows path.
    { cwd: dirname(opts.fontPath), signal: opts.signal }
  );

  const made = (await readdir(opts.outDir)).length;
  if (made !== sheets) {
    throw new Error(`Couldn't read the video at ${Math.floor(startSec)} s`);
  }
}

function run(
  command: string,
  args: string[],
  options: { cwd: string; signal: AbortSignal }
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-2000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `ffmpeg stopped with code ${code}`));
    });
  });
}
