import { AGENT_PROMPT } from "@playbook/business-logic/pure";

/** Opens Claude Code in a folder with the prompt filled in. The user still presses Enter. */
export function claudeCodeLink(folder: string): string {
  // Not URLSearchParams: it writes spaces as "+", which this kind of link doesn't decode.
  return `claude-cli://open?cwd=${encodeURIComponent(folder)}&q=${encodeURIComponent(AGENT_PROMPT)}`;
}
