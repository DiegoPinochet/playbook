import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button, DialogFooter, Input, Label, toast } from "@playbook/ui";
import type {
  AnalysisStartInput,
  MatchTeam,
  MatchTeams,
  TagEntity,
} from "@playbook/business-logic/pure";
import { runsFor, splitParts } from "@playbook/business-logic/pure";
import { formatTime } from "@/_components/timeline";

const ON_BY_DEFAULT = ["lineout", "scrum", "try", "turnover", "attack", "defence"];

/** How far each built-in tag can be trusted, from tests on real matches. */
const CAUTIONS: Record<string, string> = {
  kicking: "less reliable",
  linebreak: "untested",
  "missed-tackle": "untested",
  breakdown: "untested",
};

const YOUR_TEAM_OPTIONS: Array<{ value: MatchTeams["yourTeam"]; label: string }> = [
  { value: "scouted", label: "Scouted" },
  { value: "other", label: "Other" },
  { value: "none", label: "Not playing" },
];

/** Reads "90", "12:34" or "1:12:34" as seconds. */
function parseTime(text: string): number | null {
  const fields = text.trim().split(":");
  if (fields.length > 3 || !fields.every((f) => /^\d+$/.test(f))) return null;
  return fields.reduce((total, f) => total * 60 + Number(f), 0);
}

export function AnalyzeForm({
  initialTeams,
  tags,
  durationSec,
  onStart,
  onCancel,
}: {
  initialTeams: MatchTeams;
  tags: TagEntity[];
  durationSec: number;
  onStart: (input: AnalysisStartInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [teams, setTeams] = useState(initialTeams);
  const [tagIds, setTagIds] = useState(() =>
    tags
      .filter((t) => (t.isDefault ? ON_BY_DEFAULT.includes(t.id) : t.description))
      .map((t) => t.id)
  );
  const [wholeMatch, setWholeMatch] = useState(true);
  const [from, setFrom] = useState("00:00");
  const [to, setTo] = useState(() => formatTime(durationSec));
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);

  // "Ours" and "Rivals" only mean something when the user's team is on the field.
  const offered = tags.filter((t) => t.group !== "team" || teams.yourTeam !== "none");
  const chosen = offered.filter((t) => tagIds.includes(t.id));

  const range = useMemo(() => {
    if (wholeMatch) return { startSec: 0, endSec: durationSec };
    const startSec = parseTime(from);
    const typedEnd = parseTime(to);
    if (startSec === null || typedEnd === null) return null;
    const endSec = Math.min(typedEnd, durationSec);
    return endSec - startSec >= 2 ? { startSec, endSec } : null;
  }, [wholeMatch, from, to, durationSec]);
  const parts = range ? splitParts(range.startSec, range.endSec) : [];
  const images = parts.reduce((sum, p) => sum + p.sheets, 0);
  const runs = runsFor(parts.length);

  const named = [teams.scouted, teams.other].every((t) => t.name.trim() && t.shirt.trim());
  const ready = named && range && agreed && chosen.some((t) => t.kind === "event") && !starting;

  async function start() {
    if (!range) return;
    setStarting(true);
    try {
      await onStart({ teams, tagIds: chosen.map((t) => t.id), ...range });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start the analysis");
    } finally {
      setStarting(false);
    }
  }

  function toggle(id: string) {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }

  return (
    <>
      <div className="max-h-[55vh] space-y-5 overflow-auto pr-1 text-sm">
        <section className="space-y-2">
          <h3 className="font-medium">Teams</h3>
          <TeamFields
            label="Scouted team"
            team={teams.scouted}
            onChange={(scouted) => setTeams({ ...teams, scouted })}
          />
          <TeamFields
            label="Other team"
            team={teams.other}
            onChange={(other) => setTeams({ ...teams, other })}
          />
          <fieldset className="flex items-center gap-4">
            <legend className="mb-1 text-xs text-muted-foreground">Your team is</legend>
            {YOUR_TEAM_OPTIONS.map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="your-team"
                  checked={teams.yourTeam === value}
                  onChange={() => setTeams({ ...teams, yourTeam: value })}
                  className="accent-primary"
                />
                {label}
              </label>
            ))}
          </fieldset>
        </section>

        <fieldset className="flex items-center gap-4">
          <legend className="mb-1 font-medium">Part of the match</legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="range"
              checked={wholeMatch}
              onChange={() => setWholeMatch(true)}
              className="accent-primary"
            />
            Whole match
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="range"
              checked={!wholeMatch}
              onChange={() => setWholeMatch(false)}
              className="accent-primary"
            />
            From
          </label>
          <Input
            aria-label="From"
            className="h-7 w-20"
            disabled={wholeMatch}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          to
          <Input
            aria-label="To"
            className="h-7 w-20"
            disabled={wholeMatch}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </fieldset>
        <p className="text-xs text-muted-foreground">
          {range
            ? `${images} images, sent to your agent in ${runs} ${runs === 1 ? "run" : "runs"}.`
            : "Write times as mm:ss, with the end after the start."}
        </p>

        {(["event", "detail"] as const).map((kind) => (
          <section key={kind}>
            <h3 className="mb-1 font-medium">{kind === "event" ? "Look for" : "Add detail"}</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {offered
                .filter((t) => t.kind === kind)
                .map((t) => {
                  const note = CAUTIONS[t.id] ?? (t.description ? "" : "no description");
                  return (
                    <label key={t.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={tagIds.includes(t.id)}
                        onChange={() => toggle(t.id)}
                        className="accent-primary"
                      />
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      {t.label}
                      {note && <span className="text-xs text-muted-foreground">({note})</span>}
                    </label>
                  );
                })}
            </div>
          </section>
        ))}
        <p className="text-xs text-muted-foreground">
          Attack and defence are from the scouted team's side. What each tag means is in{" "}
          <Link to="/settings" className="underline">
            Settings
          </Link>
          .
        </p>
      </div>
      {/* Outside the scrolling area: it is the reason Prepare stays disabled. */}
      <label className="flex items-start gap-2 rounded-md border border-border p-3 text-sm">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 accent-primary"
        />
        <span>
          {images} images from this video, the team details and the tag descriptions will go to my
          agent's AI provider. I'm allowed to share them.
        </span>
      </label>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!ready} onClick={start}>
          Prepare
        </Button>
      </DialogFooter>
    </>
  );
}

function TeamFields({
  label,
  team,
  onChange,
}: {
  label: string;
  team: MatchTeam;
  onChange: (team: MatchTeam) => void;
}) {
  const fields = [
    { key: "name", text: label, max: 80, placeholder: "" },
    { key: "shirt", text: "Shirt", max: 80, placeholder: "black and red hoops" },
    { key: "scoreboardName", text: "On scoreboard", max: 40, placeholder: "optional" },
  ] as const;
  return (
    <div className="grid grid-cols-3 gap-2">
      {fields.map(({ key, text, max, placeholder }) => {
        const id = `${label}-${key}`.replace(/\s+/g, "-");
        return (
          <div key={key}>
            <Label htmlFor={id} className="text-xs text-muted-foreground">
              {text}
            </Label>
            <Input
              id={id}
              className="h-8"
              maxLength={max}
              placeholder={placeholder}
              value={team[key]}
              onChange={(e) => onChange({ ...team, [key]: e.target.value })}
            />
          </div>
        );
      })}
    </div>
  );
}
