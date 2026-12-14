import { app, shell } from "electron";
import { claudeCodeLink } from "./claude-code-link";
import type { OpenAgentResult } from "../../preload/api";

/**
 * Claude Code registers its link the first time someone uses it in a terminal, so false means
 * either not installed or installed and never used.
 */
export function isClaudeCodeReady(): boolean {
  return app.getApplicationNameForProtocol("claude-cli://") !== "";
}

export async function openClaudeCode(folder: string): Promise<OpenAgentResult> {
  // Claude Code refuses links to Windows network folders.
  if (folder.startsWith("\\\\")) return { opened: false, reason: "network-path" };
  if (!isClaudeCodeReady()) return { opened: false, reason: "not-set-up" };
  await shell.openExternal(claudeCodeLink(folder));
  return { opened: true };
}
