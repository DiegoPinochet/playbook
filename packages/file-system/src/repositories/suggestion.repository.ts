import { readdir, rm } from "node:fs/promises";
import { atomicWriteJson, readJsonOrSkip } from "../atomic-write";
import * as paths from "../paths";

type SuggestionRecord = { id: string };

export const suggestionRepository = {
  /** Unparsed, because older versions of the app left files with another shape here. */
  async list(platform: string, opponentSlug: string, matchSlug: string): Promise<unknown[]> {
    const dir = paths.suggestionsDir(platform, opponentSlug, matchSlug);
    const names = await readdir(dir).catch((err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") return [];
      throw err;
    });
    return Promise.all(
      names
        .filter((name) => name.endsWith(".json"))
        .map((name) =>
          readJsonOrSkip<unknown>(
            paths.suggestionFile(platform, opponentSlug, matchSlug, name.replace(/\.json$/, ""))
          )
        )
    );
  },

  async save(
    platform: string,
    opponentSlug: string,
    matchSlug: string,
    record: SuggestionRecord
  ): Promise<void> {
    await atomicWriteJson(
      paths.suggestionFile(platform, opponentSlug, matchSlug, record.id),
      record
    );
  },

  async remove(
    platform: string,
    opponentSlug: string,
    matchSlug: string,
    suggestionId: string
  ): Promise<void> {
    await rm(paths.suggestionFile(platform, opponentSlug, matchSlug, suggestionId), {
      force: true,
    });
  },
};
