import { atomicWriteJson, readJson } from "../atomic-write";
import * as paths from "../paths";

type TeamRecord = {
  name: string;
  shortNames: string[];
  shirt: string;
  notes: string;
};

export const teamRepository = {
  async read(platform: string): Promise<TeamRecord | null> {
    return readJson<TeamRecord>(paths.teamFile(platform));
  },

  async write(platform: string, team: TeamRecord): Promise<void> {
    await atomicWriteJson(paths.teamFile(platform), team);
  },
};
