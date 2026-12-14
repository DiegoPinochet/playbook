import { useEffect, useState } from "react";
import { Button, Card, Label, Textarea, toast } from "@playbook/ui";
import type { TagEntity, TagKind } from "@playbook/business-logic/pure";
import { groupTags, TAG_DESCRIPTION_MAX } from "@playbook/business-logic/pure";

const KIND_LABELS: Record<TagKind, string> = {
  detail: "Adds detail to a moment",
  event: "Marks a moment",
};

export function TagsTab({ platform }: { platform: string }) {
  const [tags, setTags] = useState<TagEntity[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    window.api.clips
      .listTags(platform)
      .then(setTags)
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "Could not load tags")
      );
  }, [platform]);

  async function save(tagId: string, changes: { description: string; kind?: TagKind }) {
    try {
      const updated = await window.api.clips.updateTagGuide(platform, { tagId, ...changes });
      setTags((prev) => prev.map((t) => (t.id === tagId ? updated : t)));
      setEditingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the tag");
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Say what each tag means. You see it as a tooltip when tagging, and an AI agent uses it to
        decide what to look for.
      </p>
      {groupTags(tags).map(({ group, label, tags: groupedTags }) => (
        <section key={group}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </h2>
          <Card className="divide-y divide-border">
            {groupedTags.map((tag) =>
              editingId === tag.id ? (
                <TagForm
                  key={tag.id}
                  tag={tag}
                  onCancel={() => setEditingId(null)}
                  onSave={(changes) => save(tag.id, changes)}
                />
              ) : (
                <div key={tag.id} className="flex items-start gap-3 p-3">
                  <TagName tag={tag} />
                  <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                    {tag.description ||
                      (tag.isDefault
                        ? "No description yet."
                        : "No description. The AI only sees the name.")}
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${tag.label}`}
                    onClick={() => setEditingId(tag.id)}
                  >
                    Edit
                  </Button>
                </div>
              )
            )}
          </Card>
        </section>
      ))}
    </div>
  );
}

function TagName({ tag }: { tag: TagEntity }) {
  return (
    <span className="flex w-36 shrink-0 items-center gap-2 text-sm font-medium">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
      {tag.label}
    </span>
  );
}

function TagForm({
  tag,
  onCancel,
  onSave,
}: {
  tag: TagEntity;
  onCancel: () => void;
  onSave: (changes: { description: string; kind?: TagKind }) => Promise<void>;
}) {
  const [description, setDescription] = useState(tag.description);
  const [kind, setKind] = useState(tag.kind);
  const fieldId = `tag-${tag.id}`;

  return (
    <div className="space-y-3 p-3">
      <TagName tag={tag} />
      <div>
        <Label htmlFor={fieldId}>Description</Label>
        <Textarea
          id={fieldId}
          rows={3}
          autoFocus
          maxLength={TAG_DESCRIPTION_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="mt-1 text-right text-xs text-muted-foreground">
          {description.length}/{TAG_DESCRIPTION_MAX}
        </div>
      </div>
      {!tag.isDefault && (
        <fieldset className="flex items-center gap-4 text-sm">
          <legend className="mb-1 text-sm font-medium">This tag</legend>
          {(["detail", "event"] as const).map((option) => (
            <label key={option} className="flex items-center gap-2">
              <input
                type="radio"
                name={`${fieldId}-kind`}
                checked={kind === option}
                onChange={() => setKind(option)}
                className="accent-primary"
              />
              {KIND_LABELS[option]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex justify-end gap-2">
        {tag.isDefault && tag.defaultDescription && tag.description !== tag.defaultDescription && (
          <Button
            size="sm"
            variant="ghost"
            className="mr-auto"
            onClick={() => onSave({ description: "" })}
          >
            Reset to default
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={() => onSave(tag.isDefault ? { description } : { description, kind })}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
