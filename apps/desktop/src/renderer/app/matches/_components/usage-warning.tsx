import { TriangleAlert } from "lucide-react";
import { estimateUsage } from "@playbook/business-logic/pure";

/** Says what an analysis costs before the user commits to it. */
export function UsageWarning({ parts }: { parts: number }) {
  const { tokens, minutes, lowPercent, highPercent } = estimateUsage(parts);
  const amount =
    tokens >= 1e6 ? `${(tokens / 1e6).toFixed(1)} million` : `${Math.round(tokens / 1000)},000`;

  return (
    <div className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
      <div className="space-y-1">
        <p className="font-medium">
          This will use about {lowPercent}–{highPercent}% of a 5-hour limit on Claude Max 5x
        </p>
        <p className="text-xs text-muted-foreground">
          About {amount} tokens and {minutes} min, estimated from real matches.
          {/* Max 5x allows five times what Pro does. */}
          {highPercent * 5 >= 100 &&
            " On Claude Pro it can take more than a whole 5-hour limit."}{" "}
          Playbook can't see what you have left: type /usage in Claude Code to check. If you run
          out, finished parts are kept and you can continue later.
        </p>
      </div>
    </div>
  );
}
