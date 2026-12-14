import { useState } from "react";
import { Badge, Button, Card } from "@playbook/ui";
import type { SuggestionEntity, TagEntity } from "@playbook/business-logic/pure";
import { formatTime } from "@/_components/timeline";
import { useAnalysisStore } from "@/_stores/analysis.store";

function confidenceLabel(confidence: number): string {
  if (confidence >= 0.8) return "High";
  return confidence >= 0.5 ? "Medium" : "Low";
}

export function SuggestionCard({
  suggestion,
  tags,
  onSelect,
}: {
  suggestion: SuggestionEntity;
  tags: TagEntity[];
  onSelect: () => void;
}) {
  const { accept, dismiss, restore } = useAnalysisStore();
  const [busy, setBusy] = useState(false);

  async function run(action: (id: string) => Promise<void>) {
    setBusy(true);
    await action(suggestion.id);
    setBusy(false);
  }

  return (
    <Card className="p-2.5">
      <button type="button" onClick={onSelect} className="w-full text-left">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-mono">
            {formatTime(suggestion.startSec)} → {formatTime(suggestion.endSec)}
          </span>
          <span>{confidenceLabel(suggestion.confidence)} confidence</span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {suggestion.tagIds.map((id) => {
            const tag = tags.find((t) => t.id === id);
            return tag ? (
              <Badge key={id} variant="outline" className="gap-1 text-[10px]">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: tag.color }} />
                {tag.label}
              </Badge>
            ) : null;
          })}
          {suggestion.playerNumbers.map((n) => (
            <Badge key={n} variant="secondary" className="text-[10px]">
              #{n}
            </Badge>
          ))}
        </div>
        {suggestion.reason && (
          <p className="mt-1.5 text-xs text-muted-foreground">{suggestion.reason}</p>
        )}
      </button>
      {suggestion.status !== "accepted" && (
        <div className="mt-2 flex justify-end gap-1">
          {suggestion.status === "pending" ? (
            <>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(dismiss)}>
                Dismiss
              </Button>
              <Button size="sm" disabled={busy} onClick={() => run(accept)}>
                Accept
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(restore)}>
              Restore
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
