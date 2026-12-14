import { create } from "zustand";
import { toast } from "@playbook/ui";
import type { MatchContext } from "@playbook/business-logic";
import type { AnalysisState } from "../../preload/api";
import { useClipsStore } from "./clips.store";

const POLL_MS = 3000;

type AnalysisStore = {
  ctx: MatchContext | null;
  state: AnalysisState | null;
  /** When the user last sent the job to an agent from this window. */
  sentAt: number | null;
  /** Follows a match until the returned function is called. */
  watch: (ctx: MatchContext) => () => void;
  refresh: () => Promise<void>;
  markSent: () => void;
  accept: (id: string) => Promise<void>;
  dismiss: (id: string) => Promise<void>;
  restore: (id: string) => Promise<void>;
};

export const useAnalysisStore = create<AnalysisStore>((set, get) => {
  async function review(action: "accept" | "dismiss" | "restore", id: string) {
    const { ctx, refresh } = get();
    if (!ctx) return;
    try {
      await window.api.suggestions[action](ctx, id);
      await refresh();
      if (action === "accept" && get().ctx === ctx) await useClipsStore.getState().load(ctx);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the suggestion");
    }
  }

  return {
    ctx: null,
    state: null,
    sentAt: null,
    watch: (ctx) => {
      set({ ctx, state: null, sentAt: null });
      const poll = () =>
        get()
          .refresh()
          .catch((err: unknown) => console.error("[analysis] status", err));
      void poll();
      const timer = setInterval(() => {
        // With no job there is nothing to wait for: starting one refreshes by itself.
        if (get().state?.job) void poll();
      }, POLL_MS);
      return () => {
        clearInterval(timer);
        set({ ctx: null, state: null });
      };
    },
    refresh: async () => {
      const { ctx } = get();
      if (!ctx) return;
      const state = await window.api.analysis.status(ctx);
      // The user may have moved to another match while this was loading.
      if (get().ctx !== ctx) return;
      set({ state });
      if (state.error) toast.error(`Could not prepare the match: ${state.error}`);
    },
    markSent: () => set({ sentAt: Date.now() }),
    accept: (id) => review("accept", id),
    dismiss: (id) => review("dismiss", id),
    restore: (id) => review("restore", id),
  };
});
