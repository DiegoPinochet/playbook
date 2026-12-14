import { getTeamUseCase, saveTeamUseCase, type TeamEntity } from "@playbook/business-logic";
import { handle } from "./_helpers";

export function registerTeamHandlers(): void {
  handle<[string], TeamEntity | null>("team.get", (_e, platform) => getTeamUseCase(platform));

  handle<[string, TeamEntity], TeamEntity>("team.save", (_e, platform, team) =>
    saveTeamUseCase(platform, team)
  );
}
