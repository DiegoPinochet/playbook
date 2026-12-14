import { expect, it } from "vitest";
import { AGENT_PROMPT } from "@playbook/business-logic/pure";
import { claudeCodeLink } from "./claude-code-link";

it("keeps folders with spaces and accents intact", () => {
  const folder = "/Users/ñandú/Año 1 + d'or & co/job";
  const link = claudeCodeLink(folder);
  expect(link.startsWith("claude-cli://open?cwd=")).toBe(true);
  expect(link).not.toContain("+");
  const params = new URL(link).searchParams;
  expect(params.get("cwd")).toBe(folder);
  expect(params.get("q")).toBe(AGENT_PROMPT);
});
