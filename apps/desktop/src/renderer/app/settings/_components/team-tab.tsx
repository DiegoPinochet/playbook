import { useEffect, useState } from "react";
import { Button, Input, Label, Textarea, toast } from "@playbook/ui";
import type { TeamEntity } from "@playbook/business-logic/pure";
import { TEAM_NOTES_MAX } from "@playbook/business-logic/pure";

export function TeamTab({ platform }: { platform: string }) {
  const [name, setName] = useState("");
  const [shortNames, setShortNames] = useState("");
  const [shirt, setShirt] = useState("");
  const [notes, setNotes] = useState("");
  // Saving before the stored team has loaded would overwrite it with a blank form.
  const [loaded, setLoaded] = useState(false);

  function fill(team: TeamEntity) {
    setName(team.name);
    setShortNames(team.shortNames.join(", "));
    setShirt(team.shirt);
    setNotes(team.notes);
  }

  useEffect(() => {
    window.api.team
      .get(platform)
      .then((team) => {
        if (team) fill(team);
        setLoaded(true);
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "Could not load your team")
      );
  }, [platform]);

  async function save() {
    try {
      fill(
        await window.api.team.save(platform, {
          name,
          shortNames: shortNames.split(","),
          shirt,
          notes,
        })
      );
      toast.success("Team saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your team");
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Tells an AI agent which side is yours when your team is in the match.
      </p>
      <div>
        <Label htmlFor="team-name">Name</Label>
        <Input
          id="team-name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="team-short">Short names</Label>
        <Input
          id="team-short"
          maxLength={200}
          placeholder="As in match titles or on scoreboards, separated by commas"
          value={shortNames}
          onChange={(e) => setShortNames(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="team-shirt">Usual shirt</Label>
        <Input
          id="team-shirt"
          placeholder="white with blue hoops"
          maxLength={80}
          value={shirt}
          onChange={(e) => setShirt(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="team-notes">Notes for the AI agent</Label>
        <Textarea
          id="team-notes"
          rows={4}
          maxLength={TEAM_NOTES_MAX}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="mt-1 text-right text-xs text-muted-foreground">
          {notes.length}/{TEAM_NOTES_MAX}
        </div>
      </div>
      <div className="flex justify-end">
        <Button disabled={!loaded || !name.trim()} onClick={save}>
          Save team
        </Button>
      </div>
    </div>
  );
}
