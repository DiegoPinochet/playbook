import { atomicWriteJson, readJson } from "../atomic-write";
import * as paths from "../paths";

export const tagGuideRepository = {
  async read(platform: string): Promise<Record<string, unknown>> {
    return (await readJson<Record<string, unknown>>(paths.tagGuidesFile(platform))) ?? {};
  },

  async write(platform: string, guides: Record<string, unknown>): Promise<void> {
    await atomicWriteJson(paths.tagGuidesFile(platform), guides);
  },
};
