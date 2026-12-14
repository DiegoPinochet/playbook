import { z } from "zod";
import type { AnalysisJob } from "./analysis-job.entity";

/** Covers the timing errors measured against hand-made clips. */
const PAD_START_SEC = 6;
const PAD_END_SEC = 2;
const REASON_MAX = 500;

export type Span = { startSec: number; endSec: number; tagIds: string[] };

export type FoundEvent = Span & {
  /** Times as the agent gave them. startSec and endSec add some margin around these. */
  foundStartSec: number;
  foundEndSec: number;
  playerNumbers: number[];
  confidence: number;
  reason: string;
};

const answerSchema = z.object({ events: z.array(z.unknown()) });

/** Anything optional falls back instead of failing, so one odd field can't lose an event. */
const eventSchema = z.object({
  startSec: z.number().finite(),
  endSec: z.number().finite(),
  tagIds: z.array(z.unknown()),
  playerNumbers: z.array(z.unknown()).catch([]),
  confidence: z.number().finite().catch(0),
  reason: z.string().catch(""),
});

const shirtNumberSchema = z.number().int().min(1).max(99);

/** Reads one answer file. Agent output is untrusted, so each event is checked on its own. */
export function cleanAnswer(
  raw: unknown,
  job: Pick<AnalysisJob, "startSec" | "endSec" | "eventTags" | "detailTags">
): { events: FoundEvent[]; dropped: number } {
  const known = new Set([...job.eventTags, ...job.detailTags]);
  const { events: candidates } = answerSchema.parse(raw);
  const events: FoundEvent[] = [];

  for (const candidate of candidates) {
    const parsed = eventSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const e = parsed.data;
    if (e.endSec <= e.startSec || e.startSec < job.startSec || e.startSec >= job.endSec) continue;

    const tagIds = [
      ...new Set(e.tagIds.filter((t): t is string => typeof t === "string" && known.has(t))),
    ];
    if (!tagIds.some((t) => job.eventTags.includes(t))) continue;

    events.push({
      startSec: Math.max(job.startSec, e.startSec - PAD_START_SEC),
      endSec: Math.min(job.endSec, e.endSec + PAD_END_SEC),
      foundStartSec: e.startSec,
      foundEndSec: e.endSec,
      tagIds,
      playerNumbers: [
        ...new Set(
          e.playerNumbers.filter((n): n is number => shirtNumberSchema.safeParse(n).success)
        ),
      ],
      confidence: Math.min(1, Math.max(0, e.confidence)),
      reason: e.reason.slice(0, REASON_MAX),
    });
  }

  return { events, dropped: candidates.length - events.length };
}

/** True when both mark the same kind of moment and overlap by half of the shorter one. */
export function sameMoment(a: Span, b: Span, eventTags: string[]): boolean {
  const shared = eventTags.some((t) => a.tagIds.includes(t) && b.tagIds.includes(t));
  if (!shared) return false;
  const overlap = Math.min(a.endSec, b.endSec) - Math.max(a.startSec, b.startSec);
  return overlap >= Math.min(a.endSec - a.startSec, b.endSec - b.startSec) / 2;
}

/** The margin would make separate moments that follow each other closely look like one. */
function withoutMargin(event: FoundEvent): Span {
  return { startSec: event.foundStartSec, endSec: event.foundEndSec, tagIds: event.tagIds };
}

/** Decides which new events become suggestions, next to what is already there. */
export function reconcile(
  incoming: FoundEvent[],
  pending: Array<FoundEvent & { id: string }>,
  /** Clips the user made, and suggestions already accepted or dismissed. */
  decided: Array<Span | FoundEvent>,
  eventTags: string[]
): { create: FoundEvent[]; removeIds: string[]; alreadyTagged: number } {
  const create: FoundEvent[] = [];
  const removeIds = new Set<string>();
  let alreadyTagged = 0;

  for (const event of [...incoming].sort((a, b) => b.confidence - a.confidence)) {
    const same = (other: Span | FoundEvent) =>
      sameMoment(
        withoutMargin(event),
        "foundStartSec" in other ? withoutMargin(other) : other,
        eventTags
      );
    if (decided.some(same)) {
      alreadyTagged += 1;
      continue;
    }
    if (create.some(same)) continue;
    const rivals = pending.filter((p) => !removeIds.has(p.id) && same(p));
    if (rivals.some((p) => p.confidence >= event.confidence)) continue;
    for (const rival of rivals) removeIds.add(rival.id);
    create.push(event);
  }

  return { create, removeIds: [...removeIds], alreadyTagged };
}
