import { useState } from "react";
import { Button, toast } from "@playbook/ui";

const INSTALL_URL = "https://code.claude.com/docs/en/quickstart";
const TERMINAL_URL = "https://code.claude.com/docs/en/terminal-guide";

/** Shown instead of the next step when Claude Code can't be opened on this computer yet. */
export function ClaudeCodeSetup({
  onCheck,
  onUseAnother,
}: {
  /** Looks again, and says whether Claude Code is ready now. */
  onCheck: () => Promise<boolean>;
  onUseAnother: () => void;
}) {
  const [checking, setChecking] = useState(false);
  const [stillMissing, setStillMissing] = useState(false);

  async function check() {
    setChecking(true);
    try {
      setStillMissing(!(await onCheck()));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not check for Claude Code");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <div>
        <h3 className="font-medium">Set up Claude Code first</h3>
        <p className="text-muted-foreground">
          It isn't ready on this computer yet. You only do this once, and you need a paid Claude
          plan.
        </p>
      </div>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          Install Claude Code. Skip this if you already have it in your terminal.
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <Button asChild size="sm" variant="outline">
              <a href={INSTALL_URL} target="_blank" rel="noreferrer">
                How to install
              </a>
            </Button>
            <a
              href={TERMINAL_URL}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-muted-foreground underline"
            >
              Never used a terminal?
            </a>
          </div>
        </li>
        <li>
          Open a terminal, type <code className="rounded-sm bg-muted px-1">claude</code> and sign in
          with your Claude account.
        </li>
        <li>Send it any message, such as "hello". That lets Playbook open it.</li>
      </ol>
      {stillMissing && (
        <p className="text-amber-500">
          Still not ready. Make sure you sent Claude Code a message, then check again.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onUseAnother}>
          Use another agent
        </Button>
        <Button disabled={checking} onClick={check}>
          Check again
        </Button>
      </div>
    </div>
  );
}
