import { useState } from "react";
import { Button, toast } from "@playbook/ui";
import type { AnalysisJob, MatchContext } from "@playbook/business-logic/pure";
import { AGENT_PROMPT } from "@playbook/business-logic/pure";
import { useAnalysisStore } from "@/_stores/analysis.store";
import { UsageWarning } from "./usage-warning";

export type Agent = "claude-code" | "other";

const LAST_AGENT_KEY = "analysis.agent";

export function lastAgent(): Agent {
  return localStorage.getItem(LAST_AGENT_KEY) === "other" ? "other" : "claude-code";
}

export function rememberAgent(agent: Agent): void {
  localStorage.setItem(LAST_AGENT_KEY, agent);
}

/** Last step of an analysis: get the job folder in front of the user's agent. */
export function AgentHandoff({
  ctx,
  job,
  folder,
  partsLeft,
  agent,
  onAgentChange,
  onNotReady,
  onSent,
}: {
  ctx: MatchContext;
  job: AnalysisJob;
  folder: string;
  partsLeft: number;
  agent: Agent;
  onAgentChange: (agent: Agent) => void;
  /** Claude Code turned out not to be set up after all. */
  onNotReady: () => void;
  onSent: () => void;
}) {
  const [inNetworkFolder, setInNetworkFolder] = useState(false);

  async function open() {
    try {
      const result = await window.api.analysis.openClaudeCode(ctx, job.id);
      if (result.opened) {
        useAnalysisStore.getState().markSent();
        onSent();
      } else if (result.reason === "not-set-up") onNotReady();
      else setInNetworkFolder(true);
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
              onChange={() => onAgentChange(option)}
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
          {inNetworkFolder && (
            <p className="text-amber-500">
              Claude Code can't be opened in a network folder from here. Use the steps below.
            </p>
          )}
        </div>
      )}

      {(agent === "other" || inNetworkFolder) && (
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
