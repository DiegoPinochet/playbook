import { useState } from "react";
import { Button, toast } from "@playbook/ui";
import type { AnalysisJob, MatchContext } from "@playbook/business-logic/pure";
import { AGENT_PROMPT } from "@playbook/business-logic/pure";
import { useAnalysisStore } from "@/_stores/analysis.store";
import { UsageWarning } from "./usage-warning";

type Agent = "claude-code" | "other";

const LAST_AGENT_KEY = "analysis.agent";

function lastAgent(): Agent {
  return localStorage.getItem(LAST_AGENT_KEY) === "other" ? "other" : "claude-code";
}

const PROBLEMS = {
  "not-set-up":
    "Claude Code isn't ready for this yet. Open it once, send it any message, then try again. Or use the steps below.",
  "network-path": "Claude Code can't be opened in a network folder from here. Use the steps below.",
};

/** Returns a message when Claude Code couldn't be opened. */
async function openClaudeCode(ctx: MatchContext, jobId: string): Promise<string | null> {
  const result = await window.api.analysis.openClaudeCode(ctx, jobId);
  if (!result.opened) return PROBLEMS[result.reason];
  useAnalysisStore.getState().markSent();
  return null;
}

/** Last step of an analysis: get the job folder in front of the user's agent. */
export function AgentHandoff({
  ctx,
  job,
  folder,
  partsLeft,
  onSent,
}: {
  ctx: MatchContext;
  job: AnalysisJob;
  folder: string;
  partsLeft: number;
  onSent: () => void;
}) {
  const [agent, setAgent] = useState<Agent>(lastAgent);
  const [problem, setProblem] = useState<string | null>(null);

  function pick(next: Agent) {
    localStorage.setItem(LAST_AGENT_KEY, next);
    setAgent(next);
    setProblem(null);
  }

  async function open() {
    try {
      const message = await openClaudeCode(ctx, job.id);
      setProblem(message);
      if (!message) onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open Claude Code");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Work in the folder "${folder}". ${AGENT_PROMPT}`);
      useAnalysisStore.getState().markSent();
      toast.success("Request copied");
    } catch {
      toast.error("Could not copy the request");
    }
  }

  return (
    <div className="space-y-4 text-sm">
      {partsLeft > 0 && <UsageWarning parts={partsLeft} />}
      <fieldset className="flex items-center gap-4">
        <legend className="mb-1 font-medium">Agent</legend>
        {(["claude-code", "other"] as const).map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="agent"
              checked={agent === option}
              onChange={() => pick(option)}
              className="accent-primary"
            />
            {option === "claude-code" ? "Claude Code" : "Another agent"}
          </label>
        ))}
      </fieldset>

      {agent === "claude-code" && (
        <div className="space-y-2">
          <p className="text-muted-foreground">
            Claude Code opens with the request written. Trust the folder if it asks, then press
            Enter.
          </p>
          <Button onClick={open}>Open Claude Code</Button>
          {problem && <p className="text-amber-500">{problem}</p>}
        </div>
      )}

      {(agent === "other" || problem) && (
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Open your agent in this folder.{" "}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                window.api.analysis
                  .showFolder(ctx, job.id)
                  .catch((err: Error) => toast.error(err.message))
              }
            >
              Show folder
            </Button>
          </li>
          <li>
            Copy the request.{" "}
            <Button size="sm" variant="outline" onClick={copy}>
              Copy
            </Button>
          </li>
          <li>Paste it and send it. The agent must be able to look at images and write files.</li>
        </ol>
      )}
    </div>
  );
}
