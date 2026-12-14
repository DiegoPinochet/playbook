import { registerSettingsHandlers } from "./settings.ipc";
import { registerOpponentsHandlers } from "./opponents.ipc";
import { registerMatchesHandlers } from "./matches.ipc";
import { registerClipsHandlers } from "./clips.ipc";
import { registerVideoHandlers } from "./video.ipc";
import { registerPlayersHandlers } from "./players.ipc";
import { registerAnnotationsHandlers } from "./annotations.ipc";
import { registerSportsHandlers } from "./sports.ipc";
import { registerTeamHandlers } from "./team.ipc";
import { registerAnalysisHandlers } from "./analysis.ipc";
import { registerSuggestionsHandlers } from "./suggestions.ipc";

export function registerIpcHandlers(): void {
  registerSettingsHandlers();
  registerOpponentsHandlers();
  registerMatchesHandlers();
  registerClipsHandlers();
  registerVideoHandlers();
  registerPlayersHandlers();
  registerAnnotationsHandlers();
  registerSportsHandlers();
  registerTeamHandlers();
  registerAnalysisHandlers();
  registerSuggestionsHandlers();
}
