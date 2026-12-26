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
        "min-w-0 shrink-0 overflow-x-auto overscroll-x-contain border-y bg-muted/20 px-3 py-2 scrollbar-thin md:max-h-[35dvh] md:overflow-auto md:px-4",
        className,
      )}
      {...props}
    >
      <div className="flex w-max items-start gap-1 md:w-auto">
        <div
          data-expanded={expanded}
          className="group/tools flex items-center gap-1 md:@container md:min-w-0 md:flex-1 md:flex-wrap"
        >
          {children}
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          className="ms-auto hidden shrink-0 md:inline-flex"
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
