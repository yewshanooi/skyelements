import { useState, type ComponentProps } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/editor/ui/button";

export function Toolbar({
  className,
  children,
  ...props
}: ComponentProps<"div">) {
  const [expanded, setExpanded] = useState(false);
  const label = expanded ? "Hide additional tools" : "Show all tools";

  return (
    <div
      data-slot="toolbar"
      role="toolbar"
      aria-label="Note formatting"
      className={cn(
        "max-h-[35dvh] shrink-0 overflow-auto border-y bg-muted/20 px-3 py-2 scrollbar-thin md:px-4",
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-1">
        <div
          data-expanded={expanded}
          className="@container group/tools flex min-w-0 flex-1 flex-wrap items-center gap-1"
        >
          {children}
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          className="ms-auto shrink-0"
          aria-expanded={expanded}
          aria-label={label}
          title={label}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown
            className={cn("transition-transform", expanded && "rotate-180")}
          />
        </Button>
      </div>
    </div>
  );
}
