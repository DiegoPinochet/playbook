import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { atomicWriteJson, readJsonOrSkip } from "../atomic-write";
import * as paths from "../paths";

/**
 * A job folder is the contract with the user's agent:
 * `frames/` and the instruction files go in, `answers/` comes back.
 */
export const analysisRepository = {
  async listJobs(platform: string, opponentSlug: string, matchSlug: string): Promise<unknown[]> {
    const dir = paths.analysisDir(platform, opponentSlug, matchSlug);
    const entries = await readdir(dir, { withFileTypes: true }).catch(ignoreMissing);
    const jobs = await Promise.all(
      (entries ?? [])
        .filter((e) => e.isDirectory())
        .map((e) => readJsonOrSkip<unknown>(join(dir, e.name, "job.json")))
    );
    return jobs.filter((job) => job !== null);
  },

  async saveJob(jobDir: string, job: unknown): Promise<void> {
    await atomicWriteJson(join(jobDir, "job.json"), job);
  },

  /** Writes the files the agent reads, keyed by path inside the job folder. */
  async writeFiles(jobDir: string, files: Record<string, string>): Promise<void> {
    await mkdir(join(jobDir, "answers"), { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      const path = join(jobDir, name);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, content, "utf8");
    }
  },

  async readAnswer(
    jobDir: string,
    partName: string
  ): Promise<{ text: string; modifiedAt: Date } | null> {
    const path = join(jobDir, "answers", `${partName}.json`);
    try {
      const [text, info] = await Promise.all([readFile(path, "utf8"), stat(path)]);
      return { text, modifiedAt: info.mtime };
    } catch (err) {
      return ignoreMissing(err);
    }
  },

  async removeAnswer(jobDir: string, partName: string): Promise<void> {
    await rm(join(jobDir, "answers", `${partName}.json`), { recursive: true, force: true });
  },

  async framesBytes(jobDir: string): Promise<number> {
    const dir = join(jobDir, "frames");
    const names = (await readdir(dir, { recursive: true }).catch(ignoreMissing)) ?? [];
    const sizes = await Promise.all(
      names.map(async (name) => {
        const info = await stat(join(dir, name));
        return info.isFile() ? info.size : 0;
      })
    );
    return sizes.reduce((sum, size) => sum + size, 0);
  },

  async removeFrames(jobDir: string): Promise<void> {
    await rm(join(jobDir, "frames"), { recursive: true, force: true });
  },

  async removeJob(jobDir: string): Promise<void> {
    await rm(jobDir, { recursive: true, force: true });
  },
};

function ignoreMissing(err: unknown): null {
  if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
  throw err;
}
