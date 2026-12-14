import { suggestionRepository } from "@playbook/file-system";
import { createClipUseCase } from "../../clips/use-cases/create-clip.use-case";
import { listTagsUseCase } from "../../clips/use-cases/list-tags.use-case";
import { inMatchOrder, type MatchContext } from "../../matches/match-context";
import type { SuggestionEntity } from "../suggestion.entity";
import { listSuggestionsUseCase } from "./list-suggestions.use-case";

export function acceptSuggestionUseCase(
  ctx: MatchContext,
  id: string
): Promise<{ clipId: string }> {
  return inMatchOrder(ctx, async () => {
    const suggestion = await find(ctx, id);
    if (suggestion.acceptedClipId) return { clipId: suggestion.acceptedClipId };

    const tags = (await listTagsUseCase(ctx.platform)).filter((t) =>
      suggestion.tagIds.includes(t.id)
    );
    const moment = tags.find((t) => t.kind === "event") ?? tags[0];
    const clip = await createClipUseCase(ctx.platform, ctx.opponentSlug, ctx.matchSlug, {
      matchId: suggestion.matchId,
      title: `${moment?.label ?? "Clip"} ${clock(suggestion.startSec)}`,
      description: suggestion.reason,
      startSec: suggestion.startSec,
      endSec: suggestion.endSec,
      tagIds: suggestion.tagIds.filter((tagId) => tags.some((t) => t.id === tagId)),
      playerNumbers: suggestion.playerNumbers,
    });
    await save(ctx, { ...suggestion, status: "accepted", acceptedClipId: clip.id });
    return { clipId: clip.id };
  });
}

export function dismissSuggestionUseCase(ctx: MatchContext, id: string): Promise<void> {
  return move(ctx, id, "pending", "dismissed");
}

export function restoreSuggestionUseCase(ctx: MatchContext, id: string): Promise<void> {
  return move(ctx, id, "dismissed", "pending");
}

function move(
  ctx: MatchContext,
  id: string,
  from: SuggestionEntity["status"],
  to: SuggestionEntity["status"]
): Promise<void> {
  return inMatchOrder(ctx, async () => {
    const suggestion = await find(ctx, id);
    if (suggestion.status === to) return;
    if (suggestion.status !== from) throw new Error(`This suggestion is ${suggestion.status}`);
    await save(ctx, { ...suggestion, status: to });
  });
}

async function find(ctx: MatchContext, id: string): Promise<SuggestionEntity> {
  const suggestion = (await listSuggestionsUseCase(ctx)).find((s) => s.id === id);
  if (!suggestion) throw new Error("Suggestion not found");
  return suggestion;
}

function save(ctx: MatchContext, suggestion: SuggestionEntity): Promise<void> {
  return suggestionRepository.save(ctx.platform, ctx.opponentSlug, ctx.matchSlug, suggestion);
}

function clock(sec: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const total = Math.floor(sec);
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
