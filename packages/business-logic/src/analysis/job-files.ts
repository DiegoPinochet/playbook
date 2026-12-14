import type { MatchTeam, MatchTeams } from "../matches/match.entity";
import { PART_SEC, SHEET_SEC, type AnalysisPart } from "./analysis-job.entity";

export type JobTag = { id: string; label: string; description: string };

export const AGENT_PROMPT = "Read INSTRUCTIONS.md in this folder and follow it.";

/** Project settings for Claude Code. They apply only once the user trusts the job folder. */
export const AGENT_SETTINGS = { permissions: { allow: ["Edit(/answers/**)"] } };

/** One frame covers 2 seconds, so anything shorter may contain no frame at all. */
const SHORTEST_PART_SEC = 2;

export function partName(part: number): string {
  return `part-${String(part).padStart(2, "0")}`;
}

export function splitParts(startSec: number, endSec: number): AnalysisPart[] {
  const parts: AnalysisPart[] = [];
  for (let s = startSec; endSec - s >= SHORTEST_PART_SEC; s += PART_SEC) {
    const e = Math.min(s + PART_SEC, endSec);
    parts.push({
      part: parts.length + 1,
      startSec: s,
      endSec: e,
      sheets: Math.ceil((e - s) / SHEET_SEC),
    });
  }
  return parts;
}

export function buildInstructions(parts: AnalysisPart[]): string {
  const lines = parts.map(
    (p) =>
      `- ${partName(p.part)} (${p.sheets} ${p.sheets === 1 ? "sheet" : "sheets"}): ${Math.floor(p.startSec)} to ${Math.floor(p.endSec)} s`
  );
  return `# Tag a rugby match from frames

Each sheet is a 3x3 grid of video frames, read left to right and top to bottom, 2 seconds apart.
The yellow text on each frame is its time in the video (h:mm:ss). Answer in seconds from the start of the video.

## What to do

1. Read \`GUIDE.md\` and \`answer.schema.json\`.
2. Take the parts below in order. Skip any part that already has a file in \`answers/\`.
3. Look at every sheet of the part, in \`frames/part-NN/\`. If an event runs past the end of the part, or there may be a try near the end, also look at the first 4 sheets of the next part.
4. Report only events that start in this part. Write \`answers/part-NN.json\` before you move on to the next part.
5. Keep going until every part below has a file in \`answers/\`. Don't stop partway to ask or to report progress. If you can start helper agents, give each one a group of up to 10 parts, at most 3 helpers at a time, and check at the end that no part is missing. A helper follows these same steps for its own parts only and starts no helpers.
6. Report only what you can see. If a part has no events, write an empty \`events\` list. Use only files in this folder, and write only inside \`answers/\`.

## Parts

${lines.join("\n")}
`;
}

export function buildGuide({
  teams,
  eventTags,
  detailTags,
  teamNotes,
}: {
  teams: MatchTeams;
  eventTags: JobTag[];
  detailTags: JobTag[];
  teamNotes: string;
}): string {
  const team = ({ name, shirt, scoreboardName }: MatchTeam) =>
    `${name}${scoreboardName ? `, shown as ${scoreboardName} on the scoreboard` : ""}. Shirt: ${shirt}.`;
  const list = (tags: JobTag[]) =>
    tags
      .map((t) => {
        const meaning = t.description || "no definition given; use only if the name is clear";
        return `- \`${t.id}\` (${t.label}): ${meaning}`;
      })
      .join("\n");
  const ownTeam =
    teams.yourTeam === "none"
      ? "The user's own team is not playing."
      : `The user's own team is ${teams[teams.yourTeam].name}.`;

  const sections = [
    `# Guide

## Teams

- Scouted team: ${team(teams.scouted)}
- Other team: ${team(teams.other)}
- ${ownTeam}`,
  ];
  if (teams.yourTeam !== "none" && teamNotes) {
    sections.push(`## Notes about the user's own team

${teamNotes}`);
  }
  sections.push(`## Tags that mark a moment

Every event needs at least one of these.

${list(eventTags)}`);
  if (detailTags.length > 0) {
    sections.push(`## Tags that add detail

Add the ones that apply to an event. Never report one by itself.

${list(detailTags)}

If a tag is about where on the field something happens, use the place where it starts.`);
  }
  sections.push(`## General rules

- Replays are never events.
- Teams change ends at half-time. Work out which way each team plays in each half.
- Give shirt numbers only when you can read them.
- Use \`confidence\` from 0 to 1, and give one short reason.`);

  return `${sections.join("\n\n")}\n`;
}

export function buildAnswerSchema(tagIds: string[]): object {
  const properties = {
    startSec: { type: "number" },
    endSec: { type: "number" },
    tagIds: { type: "array", minItems: 1, items: { enum: tagIds } },
    playerNumbers: { type: "array", items: { type: "integer", minimum: 1, maximum: 99 } },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    reason: { type: "string" },
  };
  return {
    type: "object",
    required: ["version", "part", "events"],
    properties: {
      version: { const: 1 },
      part: { type: "integer" },
      events: {
        type: "array",
        items: { type: "object", required: Object.keys(properties), properties },
      },
    },
  };
}
