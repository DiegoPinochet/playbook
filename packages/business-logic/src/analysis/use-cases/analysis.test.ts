import { chmod, mkdir, mkdtemp, readdir, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { MatchContext } from "../../matches/match-context";
import {
  acceptSuggestionUseCase,
  dismissSuggestionUseCase,
  restoreSuggestionUseCase,
} from "../../suggestions/use-cases/review-suggestion.use-case";
import type { AnalysisStartInput } from "../analysis-job.entity";
import {
  discardAnalysisUseCase,
  openAnalysisUseCase,
  retryPartUseCase,
} from "./manage-analysis.use-case";
import { startAnalysisUseCase } from "./start-analysis.use-case";
import { finishAnalysisUseCase, syncAnalysisUseCase } from "./sync-analysis.use-case";

const MATCH_ID = "69c6846f-dfe7-4237-a3af-809dbe51b41d";
const CLIP_ID = "349de5c7-a4fd-49eb-8c8e-55c3b39f975c";
const NOW = "2026-01-01T00:00:00.000Z";

const input: AnalysisStartInput = {
  teams: {
    scouted: { name: "OR", shirt: "red", scoreboardName: "" },
    other: { name: "OB", shirt: "white", scoreboardName: "" },
    yourTeam: "none",
  },
  tagIds: ["lineout", "scrum", "attack", "zona-roja"],
  startSec: 0,
  endSec: 5777,
};

let platform: string;
let ctx: MatchContext;
let matchDir: string;

const json = async (path: string) => JSON.parse(await readFile(join(matchDir, path), "utf8"));
const names = (path: string) => readdir(join(matchDir, path)).catch(() => [] as string[]);
const event = (startSec: number, tagIds: string[], confidence = 0.9) => ({
  startSec,
  endSec: startSec + 10,
  tagIds,
  playerNumbers: [],
  confidence,
  reason: "Clear throw",
});

async function answer(jobId: string, part: number, events: unknown[] | string, ageSec = 0) {
  const name = `part-${String(part).padStart(2, "0")}.json`;
  const path = join(matchDir, "analysis", jobId, "answers", name);
  await writeFile(
    path,
    typeof events === "string" ? events : JSON.stringify({ version: 1, part, events })
  );
  const at = new Date(Date.now() - ageSec * 1000);
  await utimes(path, at, at);
}

async function openJob(overrides: Partial<AnalysisStartInput> = {}) {
  const job = await startAnalysisUseCase(ctx, { ...input, ...overrides });
  await mkdir(join(matchDir, "analysis", job.id, "frames", "part-01"), { recursive: true });
  await writeFile(join(matchDir, "analysis", job.id, "frames", "part-01", "a.jpg"), "12345");
  await openAnalysisUseCase(ctx, job.id);
  return job;
}

const pending = async () =>
  (await syncAnalysisUseCase(ctx)).suggestions.filter((s) => s.status === "pending");

beforeEach(async () => {
  platform = await mkdtemp(join(tmpdir(), "playbook-"));
  ctx = { platform, opponentSlug: "or", matchSlug: "m1" };
  matchDir = join(platform, "or", "m1");
  await mkdir(join(matchDir, "clips"), { recursive: true });
  await writeFile(join(platform, "platform.json"), '{"sport":"rugby"}');
  await writeFile(
    join(platform, "tags.json"),
    JSON.stringify([
      { id: "zona-roja", label: "Zona roja", color: "#ef4444", isDefault: false, createdAt: NOW },
    ])
  );
  await writeFile(
    join(matchDir, "match.json"),
    JSON.stringify({ id: MATCH_ID, slug: "m1", title: "OB vs OR", legacy: [1, 2] })
  );
  await writeFile(
    join(matchDir, "clips", `${CLIP_ID}.json`),
    JSON.stringify({
      id: CLIP_ID,
      matchId: MATCH_ID,
      title: "Mine",
      startSec: 100,
      endSec: 110,
      tagIds: ["lineout"],
      createdAt: NOW,
    })
  );
});

afterEach(() => rm(platform, { recursive: true, force: true }));

it("writes the job folder and remembers the teams", async () => {
  const job = await startAnalysisUseCase(ctx, input);
  expect((await names(`analysis/${job.id}`)).sort()).toEqual([
    ".claude",
    "GUIDE.md",
    "INSTRUCTIONS.md",
    "answer.schema.json",
    "answers",
    "job.json",
  ]);
  expect(job).toMatchObject({
    status: "preparing",
    eventTags: ["lineout", "scrum"],
    detailTags: ["attack", "zona-roja"],
  });
  expect(await json("match.json")).toEqual({
    id: MATCH_ID,
    slug: "m1",
    title: "OB vs OR",
    legacy: [1, 2],
    teams: input.teams,
  });
});

it("allows one analysis at a time, even when started twice at once", async () => {
  const results = await Promise.allSettled([
    startAnalysisUseCase(ctx, input),
    startAnalysisUseCase(ctx, input),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  await expect(startAnalysisUseCase(ctx, input)).rejects.toThrow(
    "Finish the current analysis first"
  );
});

it("refuses a bad request without leaving a folder", async () => {
  await expect(startAnalysisUseCase(ctx, { ...input, tagIds: ["attack"] })).rejects.toThrow(
    "marks a moment"
  );
  await expect(startAnalysisUseCase(ctx, { ...input, startSec: 50, endSec: 40 })).rejects.toThrow();
  await writeFile(join(platform, "platform.json"), '{"sport":"football"}');
  await expect(startAnalysisUseCase(ctx, input)).rejects.toThrow("rugby");
  expect(await names("analysis")).toEqual([]);
});

it("imports answers, skipping moments that are already clips", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(101, ["lineout"]), event(150, ["scrum", "attack"])]);
  const status = await syncAnalysisUseCase(ctx);
  expect(status.suggestions.map((s) => s.tagIds)).toEqual([["scrum", "attack"]]);
  expect(status.job).toMatchObject({ importedParts: [1], alreadyTagged: 1, framesBytes: 5 });
  expect(status).toMatchObject({ partsAnswered: 1, runsLeft: 4, unreadableParts: [] });
  expect(status.lastAnswerAt).not.toBeNull();
});

it("never imports the same answers twice", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(150, ["scrum"])]);
  await Promise.all([syncAnalysisUseCase(ctx), syncAnalysisUseCase(ctx)]);
  expect(await pending()).toHaveLength(1);

  // As if the app had closed between writing suggestions and marking the part imported.
  const path = join(matchDir, "analysis", job.id, "job.json");
  const stored = JSON.parse(await readFile(path, "utf8"));
  await writeFile(path, JSON.stringify({ ...stored, importedParts: [] }));
  expect(await pending()).toHaveLength(1);
});

it("waits for a half-written answer, then reports it and lets it be redone", async () => {
  const job = await openJob();
  await answer(job.id, 2, '{"version":1,"eve', 5);
  expect((await syncAnalysisUseCase(ctx)).unreadableParts).toEqual([]);
  await answer(job.id, 2, '{"version":1,"eve', 40);
  expect(await syncAnalysisUseCase(ctx)).toMatchObject({ unreadableParts: [2], partsAnswered: 0 });
  await retryPartUseCase(ctx, job.id, 2);
  expect(await names(`analysis/${job.id}/answers`)).toEqual([]);
  expect((await syncAnalysisUseCase(ctx)).unreadableParts).toEqual([]);
});

it("counts the runs left", async () => {
  const job = await openJob();
  for (let part = 1; part <= 10; part += 1) await answer(job.id, part, []);
  expect((await syncAnalysisUseCase(ctx)).runsLeft).toBe(3);
  for (let part = 11; part <= 33; part += 1) await answer(job.id, part, []);
  expect((await syncAnalysisUseCase(ctx)).runsLeft).toBe(0);
});

it("ignores suggestions from the old version and leaves them on disk", async () => {
  await mkdir(join(matchDir, "suggestions"));
  await writeFile(join(matchDir, "suggestions", "old.json"), '{"version":1,"label":"scrum"}');
  expect((await syncAnalysisUseCase(ctx)).suggestions).toEqual([]);
  expect(await names("suggestions")).toEqual(["old.json"]);
});

it("accepts a suggestion once, as a clip", async () => {
  const job = await openJob();
  await answer(job.id, 25, [event(4360, ["attack", "scrum", "zona-roja"])]);
  const [suggestion] = await pending();
  await writeFile(join(platform, "tags.json"), "[]"); // the zone tag is gone by now

  const [first, second] = await Promise.all([
    acceptSuggestionUseCase(ctx, suggestion!.id),
    acceptSuggestionUseCase(ctx, suggestion!.id),
  ]);
  expect(second).toEqual(first);
  expect(await names("clips")).toHaveLength(2);
  expect(await json(`clips/${first!.clipId}.json`)).toMatchObject({
    title: "Scrum 1:12:34",
    description: "Clear throw",
    tagIds: ["attack", "scrum"],
  });

  await rm(join(matchDir, "clips", `${first!.clipId}.json`));
  expect(await acceptSuggestionUseCase(ctx, suggestion!.id)).toEqual(first);
  expect(await names("clips")).toHaveLength(1);
  await expect(restoreSuggestionUseCase(ctx, suggestion!.id)).rejects.toThrow("accepted");
});

it("dismisses and restores", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(150, ["scrum"])]);
  const [suggestion] = await pending();
  await dismissSuggestionUseCase(ctx, suggestion!.id);
  expect(await pending()).toHaveLength(0);
  await restoreSuggestionUseCase(ctx, suggestion!.id);
  expect(await pending()).toHaveLength(1);
});

it("finishing frees the frames and keeps the rest", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(150, ["scrum"])]);
  await pending();
  await finishAnalysisUseCase(ctx, job.id);
  expect(await names(`analysis/${job.id}`)).not.toContain("frames");
  expect(await names(`analysis/${job.id}/answers`)).toEqual(["part-01.json"]);
  const status = await syncAnalysisUseCase(ctx);
  expect(status.job).toBeNull();
  expect(status.suggestions).toHaveLength(1);
});

it("a new job replaces pending suggestions in its range only, once it is ready", async () => {
  const first = await openJob();
  await answer(first.id, 1, [event(20, ["scrum"]), event(60, ["scrum"])]);
  await answer(first.id, 5, [event(800, ["scrum"])]);
  const [dismissed] = await pending();
  await dismissSuggestionUseCase(ctx, dismissed!.id);
  await finishAnalysisUseCase(ctx, first.id);

  const second = await startAnalysisUseCase(ctx, { ...input, startSec: 0, endSec: 180 });
  expect(await pending()).toHaveLength(2);
  await openAnalysisUseCase(ctx, second.id);
  const left = (await syncAnalysisUseCase(ctx)).suggestions;
  expect(left.map((s) => [s.startSec, s.status])).toEqual([
    [14, "dismissed"],
    [794, "pending"],
  ]);
});

it("only touches a job that exists", async () => {
  await startAnalysisUseCase(ctx, input);
  await expect(discardAnalysisUseCase(ctx, "../clips")).rejects.toThrow("Analysis not found");
  await expect(finishAnalysisUseCase(ctx, "../clips")).rejects.toThrow("Analysis not found");
  expect(await names("clips")).toHaveLength(1);
});

it("keeps working next to damaged files", async () => {
  const first = await openJob();
  await finishAnalysisUseCase(ctx, first.id);
  await writeFile(join(matchDir, "analysis", first.id, "job.json"), "");
  await mkdir(join(matchDir, "suggestions"), { recursive: true });
  await writeFile(join(matchDir, "suggestions", "broken.json"), '{"vers');
  await writeFile(join(platform, "team.json"), '{"notes":"no name"}');

  const job = await openJob();
  await mkdir(join(matchDir, "analysis", job.id, "answers", "part-01.json"));
  await answer(job.id, 2, [event(200, ["scrum"])]);
  expect(await syncAnalysisUseCase(ctx)).toMatchObject({ partsAnswered: 1, unreadableParts: [1] });
  await retryPartUseCase(ctx, job.id, 1);
  expect((await syncAnalysisUseCase(ctx)).unreadableParts).toEqual([]);
});

it("doesn't mistake a moment next to an accepted one for the same", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(20, ["scrum"])]);
  await acceptSuggestionUseCase(ctx, (await pending())[0]!.id);
  await answer(job.id, 2, [event(31, ["scrum"])]);
  expect(await pending()).toHaveLength(1);
});

it("finishing first imports an answer that just arrived", async () => {
  const job = await openJob();
  await answer(job.id, 1, [event(150, ["scrum"])]);
  await finishAnalysisUseCase(ctx, job.id);
  expect(await pending()).toHaveLength(1);
});

it("can finish again after the frames couldn't be deleted", async () => {
  const job = await openJob();
  const part = join(matchDir, "analysis", job.id, "frames", "part-01");
  await chmod(part, 0o555);
  await expect(finishAnalysisUseCase(ctx, job.id)).rejects.toThrow();
  await chmod(part, 0o755);
  await finishAnalysisUseCase(ctx, job.id);
  expect(await names(`analysis/${job.id}`)).not.toContain("frames");
});
