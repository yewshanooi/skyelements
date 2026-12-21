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

  return (
    <div
      data-slot="toolbar"
      className={cn(
        "flex w-full items-start rounded-t-lg border-b bg-muted/30",
        className,
      )}
      {...props}
    >
      <div
        role="toolbar"
        className={cn(
          "relative flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2 py-2 scrollbar-thin [&>*]:shrink-0",
          expanded && "md:max-h-[35vh] md:flex-wrap md:overflow-y-auto",
        )}
      >
        {children}
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        className="me-1 mt-2 hidden md:inline-flex"
        aria-expanded={expanded}
        aria-label="Show all tools"
        title="Show all tools"
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronDown
          className={cn("transition-transform", expanded && "rotate-180")}
        />
      </Button>
    </div>
  );
}
