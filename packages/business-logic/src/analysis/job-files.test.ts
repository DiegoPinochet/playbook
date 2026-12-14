import { expect, it } from "vitest";
import { estimateUsage } from "./analysis-job.entity";
import { buildAnswerSchema, buildGuide, buildInstructions, splitParts } from "./job-files";

const sample: Parameters<typeof buildGuide>[0] = {
  teams: {
    scouted: { name: "OR", shirt: "black and red hoops", scoreboardName: "ORE" },
    other: { name: "OB", shirt: "white", scoreboardName: "" },
    yourTeam: "none",
  },
  eventTags: [{ id: "lineout", label: "Lineout", description: "From just before the throw." }],
  detailTags: [{ id: "zona-roja", label: "Zona roja", description: "" }],
  teamNotes: "Left-handed hooker",
};

it("splits a match, with a short last part", () => {
  const parts = splitParts(0, 5777);
  expect(parts).toHaveLength(33);
  expect(parts[0]).toEqual({ part: 1, startSec: 0, endSec: 180, sheets: 10 });
  expect(parts[32]).toEqual({ part: 33, startSec: 5760, endSec: 5777, sheets: 1 });
});

it("handles a duration that isn't a whole number", () => {
  expect(splitParts(0, 180.4).map((p) => p.sheets)).toEqual([10]);
});

it("lists real sheet counts and asks for the whole list in one go", () => {
  const text = buildInstructions(splitParts(0, 5777));
  expect(text).toContain("part-33 (1 sheet)");
  expect(text).toContain("Keep going until every part below has a file");
  expect(text).not.toContain("Stop after");
});

it("describes teams and tags, and flags a tag without a description", () => {
  const guide = buildGuide(sample);
  expect(guide).toContain(
    "Scouted team: OR, shown as ORE on the scoreboard. Shirt: black and red hoops."
  );
  expect(guide).toContain("Other team: OB. Shirt: white.");
  expect(guide).toContain("no definition given; use only if the name is clear");
  expect(guide).toContain("Replays are never events.");
});

it("includes team notes only when the user's team is playing", () => {
  expect(buildGuide(sample)).not.toContain("Left-handed");
  const playing = buildGuide({ ...sample, teams: { ...sample.teams, yourTeam: "other" } });
  expect(playing).toContain("Left-handed hooker");
  expect(playing).toContain("The user's own team is OB.");
});

it("limits answers to the chosen tags", () => {
  expect(JSON.stringify(buildAnswerSchema(["lineout", "attack"]))).toContain(
    '"enum":["lineout","attack"]'
  );
});

it("estimates usage from what real matches took", () => {
  expect(estimateUsage(33)).toEqual({
    tokens: 1_650_000,
    minutes: 11,
    lowPercent: 20,
    highPercent: 35,
  });
  expect(estimateUsage(1)).toEqual({ tokens: 50_000, minutes: 1, lowPercent: 1, highPercent: 2 });
});
