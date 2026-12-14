import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@playbook/ui";
import type { TagEntity } from "@playbook/business-logic/pure";

/** Shows a tag's description on hover. Tags without one get no tooltip. */
export function TagTooltip({
  tag,
  side,
  children,
}: {
  tag: TagEntity;
  side?: "top" | "right";
  children: ReactElement;
}) {
  if (!tag.description) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="max-w-xs">
        {tag.description}
      </TooltipContent>
    </Tooltip>
  );
}
