import { useState } from "react";
import { Button, toast } from "@playbook/ui";
import type { MatchContext, SuggestionEntity, TagEntity } from "@playbook/business-logic/pure";
import { useAnalysisStore } from "@/_stores/analysis.store";
import { lastAgent, openClaudeCode } from "./agent-handoff";
import { SuggestionCard } from "./suggestion-card";

const QUIET_MS = 10 * 60_000;

/** Progress of the running analysis and the suggestions waiting for review. */
export function SuggestionsPanel({
  ctx,
  tags,
  onSeek,
  onOpenDialog,
}: {
  ctx: MatchContext;
  tags: TagEntity[];
  onSeek: (sec: number) => void;
  onOpenDialog: () => void;
}) {
  const { state, sentAt, refresh } = useAnalysisStore();
  if (!state) return null;

  const { job, suggestions, partsAnswered, unreadableParts, runsLeft, lastAnswerAt } = state;
  const byStatus = (status: SuggestionEntity["status"]) =>
    suggestions.filter((s) => s.status === status);
  const pending = byStatus("pending");
  // Reviewed ones keep the panel open, so a dismissal can always be undone.
  if (!job && suggestions.length === 0) return null;

  const open = job?.status === "open" ? job : null;
  const complete = open !== null && partsAnswered === open.parts.length;
  const lastSign = Math.max(sentAt ?? 0, lastAnswerAt ? Date.parse(lastAnswerAt) : 0);
  const quiet = open && !complete && lastSign > 0 && Date.now() - lastSign > QUIET_MS;

  async function attempt(action: () => Promise<void>) {
    try {
      await action();
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  async function openAgent(jobId: string) {
    // Anything but a plain launch needs the steps in the dialog.
    if (lastAgent() === "claude-code") {
      const problem = await openClaudeCode(ctx, jobId);
      if (!problem) return;
      toast.error(problem);
    }
    onOpenDialog();
  }

  return (
    <div className="flex max-h-[55%] flex-col border-b border-border">
      <div className="space-y-2 p-3 pb-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-muted-foreground">
            Suggestions · {pending.length} to review
          </span>
          {job && (
            <span className="text-muted-foreground">
              {open
                ? `Part ${partsAnswered} of ${job.parts.length}`
                : `Preparing ${state.partsPrepared} of ${job.parts.length}`}
            </span>
          )}
        </div>

        {open && !complete && (
          <p className="text-xs text-muted-foreground">
            {runsLeft} {runsLeft === 1 ? "run" : "runs"} left. When your agent stops, open it again
            to continue.
          </p>
        )}
        {quiet && (
          <p className="text-xs text-amber-500">No new results for 10 minutes. Check your agent.</p>
        )}
        {open &&
          unreadableParts.map((part) => (
            <p key={part} className="flex items-center justify-between text-xs text-amber-500">
              Couldn't read part {part}.
              <Button
                size="sm"
                variant="ghost"
                onClick={() => attempt(() => window.api.analysis.retryPart(ctx, open.id, part))}
              >
                Try again
              </Button>
            </p>
          ))}
        {open && (open.alreadyTagged > 0 || open.dropped > 0) && (
          <p className="text-xs text-muted-foreground">
            {[
              open.alreadyTagged > 0 && `${open.alreadyTagged} already tagged`,
              open.dropped > 0 && `${open.dropped} not usable`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}

        {open && (
          <p className="text-xs text-muted-foreground">
            Images use {Math.round(open.framesBytes / 1e6)} MB until you finish. Suggestions stay.
          </p>
        )}
        {open && (
          <div className="flex gap-2">
            {!complete && (
              <Button size="sm" variant="outline" onClick={() => attempt(() => openAgent(open.id))}>
                {partsAnswered > 0 || sentAt ? "Open agent again" : "Open agent"}
              </Button>
            )}
            <Button
              size="sm"
              variant={complete ? "default" : "ghost"}
              onClick={() => attempt(() => window.api.analysis.finish(ctx, open.id))}
            >
              {complete ? "Finish" : "Finish here"}
            </Button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-auto p-2 pt-0">
        {pending.map((s) => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            tags={tags}
            onSelect={() => onSeek(s.startSec)}
          />
        ))}
        {(["accepted", "dismissed"] as const).map((status) => (
          <ReviewedList
            key={status}
            label={status === "accepted" ? "Accepted" : "Dismissed"}
            suggestions={byStatus(status)}
            tags={tags}
            onSeek={onSeek}
          />
        ))}
      </div>
    </div>
  );
}

function ReviewedList({
  label,
  suggestions,
  tags,
  onSeek,
}: {
  label: string;
  suggestions: SuggestionEntity[];
  tags: TagEntity[];
  onSeek: (sec: number) => void;
}) {
  const [open, setOpen] = useState(false);
  if (suggestions.length === 0) return null;
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="px-1 text-xs text-muted-foreground hover:text-foreground"
      >
        {open ? "▾" : "▸"} {label} ({suggestions.length})
      </button>
      {open &&
        suggestions.map((s) => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            tags={tags}
            onSelect={() => onSeek(s.startSec)}
          />
        ))}
    </div>
  );
}
