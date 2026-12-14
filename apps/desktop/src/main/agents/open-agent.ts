import { app, shell } from "electron";
import { claudeCodeLink } from "./claude-code-link";
import type { OpenAgentResult } from "../../preload/api";

export async function openClaudeCode(folder: string): Promise<OpenAgentResult> {
  // Claude Code refuses links to Windows network folders.
  if (folder.startsWith("\\\\")) return { opened: false, reason: "network-path" };
  // It registers the link the first time someone uses it, so it may be installed but not ready.
  if (!app.getApplicationNameForProtocol("claude-cli://")) {
    return { opened: false, reason: "not-set-up" };
  }
  await shell.openExternal(claudeCodeLink(folder));
  return { opened: true };
}
