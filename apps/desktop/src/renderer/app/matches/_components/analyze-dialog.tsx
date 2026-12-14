import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  toast,
} from "@playbook/ui";
import type {
  MatchContext,
  MatchEntity,
  MatchTeams,
  TagEntity,
  TeamEntity,
} from "@playbook/business-logic/pure";
import { useAnalysisStore } from "@/_stores/analysis.store";
import { AgentHandoff, lastAgent, rememberAgent, type Agent } from "./agent-handoff";
import { AnalyzeForm } from "./analyze-form";
import { ClaudeCodeSetup } from "./claude-code-setup";

/** Words only, lower case, so "OB" is found in "Fecha 3: OB vs OR" but not in "Bob". */
const words = (text: string) =>
  ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;

function suggestTeams(
  match: MatchEntity,
  opponentName: string,
  team: TeamEntity | null
): MatchTeams {
  if (match.teams) return match.teams;
  const names = team ? [team.name, ...team.shortNames] : [];
  const playing = names.some((name) => words(match.title).includes(words(name)));
  return {
    scouted: { name: opponentName, shirt: "", scoreboardName: "" },
    other: {
      name: playing ? team!.name : "",
      shirt: playing ? team!.shirt : "",
      scoreboardName: "",
    },
    yourTeam: playing ? "other" : "none",
  };
}

export function AnalyzeDialog({
  open,
  onOpenChange,
  ctx,
  match,
  opponentName,
  tags,
  durationSec,
  onTeamsSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ctx: MatchContext;
  match: MatchEntity;
  opponentName: string;
  tags: TagEntity[];
  durationSec: number;
  onTeamsSaved: (teams: MatchTeams) => void;
}) {
  const state = useAnalysisStore((s) => s.state);
  const problem = useAnalysisStore((s) => s.problem);
  const refresh = useAnalysisStore((s) => s.refresh);
  // undefined until read, so the form is only filled in once.
  const [team, setTeam] = useState<TeamEntity | null | undefined>(undefined);
  const [cancelling, setCancelling] = useState(false);
  const [agent, setAgent] = useState<Agent>(lastAgent);
  // undefined while checking.
  const [claudeCodeReady, setClaudeCodeReady] = useState<boolean | undefined>(undefined);
  const job = state?.job ?? null;
  // Checked before anything else, so nobody fills in the form and waits only to get stuck.
  const needsSetup =
    agent === "claude-code" && claudeCodeReady === false && job?.status !== "preparing";
  const checked = agent === "other" || claudeCodeReady !== undefined;

  useEffect(() => {
    if (!open) return;
    setTeam(undefined);
    window.api.team
      .get(ctx.platform)
      .then(setTeam)
      .catch(() => setTeam(null));
    setClaudeCodeReady(undefined);
    // If the check itself fails, carry on: opening Claude Code checks again.
    checkClaudeCode().catch(() => setClaudeCodeReady(true));
  }, [open, ctx.platform]);

  async function checkClaudeCode(): Promise<boolean> {
    const ready = await window.api.analysis.claudeCodeReady();
    setClaudeCodeReady(ready);
    return ready;
  }

  function pickAgent(next: Agent) {
    rememberAgent(next);
    setAgent(next);
  }

  async function cancel(jobId: string) {
    setCancelling(true);
    try {
      await window.api.analysis.cancel(ctx, jobId);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Keeps the match editor's shortcuts (I, O, Space) from firing behind the dialog. */}
      <DialogContent className="max-w-2xl" onKeyDown={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Analyze match</DialogTitle>
          <DialogDescription>
            Your own AI agent looks at images from the video and suggests clips. You decide which
            ones to keep.
          </DialogDescription>
        </DialogHeader>

        {!state && (
          <p className="text-sm text-muted-foreground">
            {problem ? `Could not check this match: ${problem}` : "Checking this match…"}
          </p>
        )}

        {state && needsSetup && (
          <ClaudeCodeSetup onCheck={checkClaudeCode} onUseAnother={() => pickAgent("other")} />
        )}

        {state && !job && !needsSetup && checked && team !== undefined && (
          <AnalyzeForm
            initialTeams={suggestTeams(match, opponentName, team)}
            tags={tags}
            durationSec={durationSec}
            onStart={async (input) => {
              await window.api.analysis.start(ctx, input);
              onTeamsSaved(input.teams);
              await refresh();
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}

        {job?.status === "preparing" && (
          <>
            <div className="space-y-2 text-sm">
              <p>
                Preparing images: {state!.partsPrepared} of {job.parts.length} parts. You can close
                this and keep working.
              </p>
              <div className="h-2 overflow-hidden rounded-sm bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${(state!.partsPrepared / job.parts.length) * 100}%` }}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" disabled={cancelling} onClick={() => cancel(job.id)}>
                Cancel analysis
              </Button>
            </DialogFooter>
          </>
        )}

        {job?.status === "open" && !needsSetup && (
          <>
            <AgentHandoff
              ctx={ctx}
              job={job}
              folder={state!.folder!}
              partsLeft={job.parts.length - state!.partsAnswered}
              agent={agent}
              onAgentChange={pickAgent}
              onNotReady={() => setClaudeCodeReady(false)}
              onSent={() => onOpenChange(false)}
            />
            <p className="text-xs text-muted-foreground">
              This analysis is still open. To start a different one, finish it first in the
              Suggestions panel.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
