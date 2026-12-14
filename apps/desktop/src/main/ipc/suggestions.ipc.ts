import {
  acceptSuggestionUseCase,
  dismissSuggestionUseCase,
  restoreSuggestionUseCase,
  type MatchContext,
} from "@playbook/business-logic";
import { handle } from "./_helpers";

export function registerSuggestionsHandlers(): void {
  handle<[MatchContext, string], { clipId: string }>("suggestions.accept", (_e, ctx, id) =>
    acceptSuggestionUseCase(ctx, id)
  );

  handle<[MatchContext, string], void>("suggestions.dismiss", (_e, ctx, id) =>
    dismissSuggestionUseCase(ctx, id)
  );

  handle<[MatchContext, string], void>("suggestions.restore", (_e, ctx, id) =>
    restoreSuggestionUseCase(ctx, id)
  );
}
