/** Where a match lives on disk. */
export type MatchContext = {
  platform: string;
  opponentSlug: string;
  matchSlug: string;
};

const queues = new Map<string, Promise<unknown>>();

/**
 * Runs tasks for one match one after another. Status is polled while the user accepts and
 * dismisses, and two of those reading the same files at once would write duplicates.
 */
export function inMatchOrder<T>(ctx: MatchContext, task: () => Promise<T>): Promise<T> {
  const key = [ctx.platform, ctx.opponentSlug, ctx.matchSlug].join("\n");
  const run = (queues.get(key) ?? Promise.resolve()).then(task, task);
  queues.set(key, run);
  const forget = () => {
    if (queues.get(key) === run) queues.delete(key);
  };
  run.then(forget, forget);
  return run;
}
