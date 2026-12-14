import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  Textarea,
  toast,
} from "@playbook/ui";
import type { ClipEntity, TagEntity, TagGroup } from "@playbook/business-logic/pure";
import {
  TAG_COLOR_PALETTE,
  DEFAULT_TAG_COLOR,
  DEFAULT_TAG_GROUP,
  TAG_GROUP_LABELS,
  TAG_GROUPS,
  groupTags,
} from "@playbook/business-logic/pure";
import { useTourStore } from "@/_stores/tour.store";
import { TagTooltip } from "./tag-tooltip";
import { formatTime } from "./timeline";

export type ClipEditorSubmit = {
  title: string;
  description: string;
  startSec: number;
  endSec: number;
  tagIds: string[];
  playerNumbers: number[];
};

type ClipEditorMode =
  | { kind: "create"; startSec: number | null; endSec: number | null }
  | { kind: "edit"; clip: ClipEntity };

export function ClipEditorDialog({
  open,
  onOpenChange,
  mode,
  tags,
  onSubmit,
  onCreateCustomTag,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ClipEditorMode;
  tags: TagEntity[];
  onSubmit: (input: ClipEditorSubmit) => Promise<void>;
  onCreateCustomTag: (label: string, color: string, group: TagGroup) => Promise<void>;
}) {
  const tourRunning = useTourStore((s) => s.running);
  const isEdit = mode.kind === "edit";
  const initialStart = mode.kind === "edit" ? mode.clip.startSec : mode.startSec;
  const initialEnd = mode.kind === "edit" ? mode.clip.endSec : mode.endSec;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [playersRaw, setPlayersRaw] = useState("");
  const [newTagLabel, setNewTagLabel] = useState("");
  const [newTagColor, setNewTagColor] = useState<string>(DEFAULT_TAG_COLOR);
  const [newTagGroup, setNewTagGroup] = useState<TagGroup>(DEFAULT_TAG_GROUP);

  useEffect(() => {
    if (!open) return;
    if (mode.kind === "edit") {
      setTitle(mode.clip.title);
      setDescription(mode.clip.description);
      setTagIds(mode.clip.tagIds);
      setPlayersRaw(mode.clip.playerNumbers.join(", "));
    } else {
      setTitle("");
      setDescription("");
      setTagIds([]);
      setPlayersRaw("");
    }
    setNewTagLabel("");
    setNewTagColor(DEFAULT_TAG_COLOR);
    setNewTagGroup(DEFAULT_TAG_GROUP);
  }, [open, mode]);

  function toggleTag(id: string) {
    if (!tagIds.includes(id)) useTourStore.getState().signal("tag-selected");
    setTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }

  async function handleNewTag() {
    if (!newTagLabel.trim()) return;
    try {
      await onCreateCustomTag(newTagLabel.trim(), newTagColor, newTagGroup);
      setNewTagLabel("");
      setNewTagColor(DEFAULT_TAG_COLOR);
      setNewTagGroup(DEFAULT_TAG_GROUP);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create tag");
    }
  }

  async function submit() {
    if (initialStart === null || initialEnd === null) return;
    const playerNumbers = playersRaw
      .split(/[\s,]+/)
      .map((s) => parseInt(s, 10))
      .filter((n) => Number.isFinite(n) && n > 0 && n < 100);
    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      startSec: initialStart,
      endSec: initialEnd,
      tagIds,
      playerNumbers,
    });
  }

  const valid =
    initialStart !== null &&
    initialEnd !== null &&
    initialEnd > initialStart &&
    title.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={!tourRunning}>
      {/* While the tour runs the dialog is non-modal, so Radix does not mark the tour card
          aria-hidden and pointer-events:none. Outside interaction still must not close it. */}
      <DialogContent
        className="max-w-xl"
        onInteractOutside={(e) => {
          if (tourRunning) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit clip" : "New clip"}</DialogTitle>
          <DialogDescription>
            {initialStart !== null && initialEnd !== null
              ? `${formatTime(initialStart)} → ${formatTime(initialEnd)} (${formatTime(initialEnd - initialStart)})`
              : "Mark in/out points first."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div data-tour="clip-title">
            <Label htmlFor="c-title">Title</Label>
            <Input
              id="c-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="c-desc">Description</Label>
            <Textarea
              id="c-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div data-tour="clip-tags">
            <Label>Tags</Label>
            <div className="mt-1 space-y-2.5">
              {groupTags(tags).map(({ group, label, tags: groupedTags }) => (
                <div key={group}>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {groupedTags.map((tag) => {
                      const active = tagIds.includes(tag.id);
                      return (
                        <TagTooltip key={tag.id} tag={tag}>
                          <button
                            type="button"
                            onClick={() => toggleTag(tag.id)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs transition-colors data-[active=true]:border-transparent data-[active=true]:text-white"
                            data-active={active}
                            style={active ? { backgroundColor: tag.color } : {}}
                          >
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: tag.color }}
                              aria-hidden
                            />
                            {tag.label}
                          </button>
                        </TagTooltip>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="Add custom tag…"
                  value={newTagLabel}
                  onChange={(e) => setNewTagLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleNewTag();
                    }
                  }}
                />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="shrink-0 gap-1.5 font-normal">
                      {TAG_GROUP_LABELS[newTagGroup]}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {TAG_GROUPS.map((group) => (
                      <DropdownMenuItem key={group} onSelect={() => setNewTagGroup(group)}>
                        {TAG_GROUP_LABELS[group]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="outline" onClick={handleNewTag} disabled={!newTagLabel.trim()}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TAG_COLOR_PALETTE.map((swatch) => {
                  const active = newTagColor === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Pick color ${swatch}`}
                      onClick={() => setNewTagColor(swatch)}
                      data-active={active}
                      className="size-5 rounded-full ring-offset-2 ring-offset-background transition-all data-[active=true]:ring-2 data-[active=true]:ring-foreground"
                      style={{ backgroundColor: swatch }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
          <div data-tour="clip-players">
            <Label htmlFor="c-players">Player numbers</Label>
            <Input
              id="c-players"
              placeholder="e.g. 7, 12"
              value={playersRaw}
              onChange={(e) => setPlayersRaw(e.target.value)}
            />
          </div>
          {tagIds.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tagIds.map((id) => {
                const tag = tags.find((t) => t.id === id);
                if (!tag) return null;
                return (
                  <Badge key={id} variant="outline" className="gap-1.5">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: tag.color }}
                      aria-hidden
                    />
                    {tag.label}
                  </Badge>
                );
              })}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button data-tour="clip-save" disabled={!valid} onClick={submit}>
            {isEdit ? "Save changes" : "Save clip"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
