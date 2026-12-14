import { suggestionRepository } from "@playbook/file-system";
import type { MatchContext } from "../../matches/match-context";
import { suggestionSchema, type SuggestionEntity } from "../suggestion.entity";

export async function listSuggestionsUseCase({
  platform,
  opponentSlug,
  matchSlug,
}: MatchContext): Promise<SuggestionEntity[]> {
  const stored = await suggestionRepository.list(platform, opponentSlug, matchSlug);
  return stored
    .flatMap((record) => suggestionSchema.safeParse(record).data ?? [])
    .sort((a, b) => a.startSec - b.startSec);
}
