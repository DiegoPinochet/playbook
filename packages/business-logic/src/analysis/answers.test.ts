import { expect, it } from "vitest";
import { cleanAnswer, reconcile, type FoundEvent } from "./answers";

const job = {
  startSec: 0,
  endSec: 1000,
  eventTags: ["lineout", "scrum"],
  detailTags: ["attack"],
};

const ev = (
  startSec: unknown,
  endSec: number,
  tagIds: string[],
  extra: Record<string, unknown> = {}
) =>
  ({
    startSec,
    endSec,
    foundStartSec: startSec,
    foundEndSec: endSec,
    tagIds,
    playerNumbers: [],
    confidence: 0.9,
    reason: "x",
    ...extra,
  }) as FoundEvent;
const answer = (...events: unknown[]) => ({ version: 1, part: 1, events });

it("pads events and stays inside the job's range", () => {
  expect(cleanAnswer(answer(ev(100, 110, ["lineout"])), job).events[0]).toMatchObject({
    startSec: 94,
    endSec: 112,
  });
  expect(cleanAnswer(answer(ev(3, 999, ["lineout"])), job).events[0]).toMatchObject({
    startSec: 0,
    endSec: 1000,
  });
});

it("cleans or drops events one by one", () => {
  const { events, dropped } = cleanAnswer(
    answer(
      ev(10, 20, ["lineout", "banana"], { playerNumbers: [4, 0, 120, "x"], confidence: 7 }),
      ev(30, 20, ["lineout"]),
      ev(40, 50, ["attack"]),
      ev(2000, 2010, ["scrum"]),
      ev("a", 5, ["scrum"]),
      null
    ),
    job
  );
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ tagIds: ["lineout"], playerNumbers: [4], confidence: 1 });
  expect(dropped).toBe(5);
});

it("shortens very long reasons to 500 characters", () => {
  const raw = answer(ev(10, 20, ["lineout"], { reason: "x".repeat(9000) }));
  expect(cleanAnswer(raw, job).events[0]!.reason).toHaveLength(500);
});

it.each([null, [], {}, { events: "no" }])("rejects something that isn't an answer: %j", (raw) => {
  expect(() => cleanAnswer(raw, job)).toThrow();
});

it("keeps the more confident of two reports of one moment", () => {
  const r = reconcile(
    [ev(170, 186, ["lineout"], { confidence: 0.9 })],
    [{ ...ev(172, 188, ["lineout"], { confidence: 0.6 }), id: "old" }],
    [],
    job.eventTags
  );
  expect(r).toMatchObject({ removeIds: ["old"], alreadyTagged: 0 });
  expect(r.create).toHaveLength(1);
});

it("keeps only one of two reports arriving together", () => {
  const r = reconcile(
    [
      ev(170, 186, ["lineout"], { confidence: 0.6 }),
      ev(172, 188, ["lineout"], { confidence: 0.9 }),
    ],
    [],
    [],
    job.eventTags
  );
  expect(r.create.map((e) => e.confidence)).toEqual([0.9]);
});

it("changes nothing when the same answers arrive twice", () => {
  const e = ev(170, 186, ["lineout"]);
  expect(reconcile([e], [{ ...e, id: "old" }], [], job.eventTags)).toEqual({
    create: [],
    removeIds: [],
    alreadyTagged: 0,
  });
});

it("skips moments that are already clips or already decided", () => {
  expect(
    reconcile([ev(94, 112, ["lineout"])], [], [ev(100, 110, ["lineout"])], job.eventTags)
  ).toEqual({ create: [], removeIds: [], alreadyTagged: 1 });
});

it("keeps two kinds of moment at the same time", () => {
  expect(
    reconcile([ev(10, 20, ["lineout"]), ev(10, 20, ["scrum"])], [], [], job.eventTags).create
  ).toHaveLength(2);
});

it("keeps short events that follow each other closely", () => {
  const raw = answer(
    ...Array.from({ length: 10 }, (_, i) => ({ ...ev(50 + i * 6, 55 + i * 6, ["scrum"]) }))
  );
  const { events } = cleanAnswer(raw, job);
  expect(reconcile(events, [], [], job.eventTags).create).toHaveLength(10);
});
