import { cn } from "cn";

import { ScrollArea, ScrollBar } from "@/components/editor/ui/scroll-area";

export function ActivityBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ScrollArea
      data-slot="activitybar"
      className={cn("w-full shrink-0 border-t border-input", className)}
    >
      <div className="flex h-10 w-max min-w-full items-center justify-between gap-2 px-3 text-xs whitespace-nowrap text-muted-foreground sm:gap-3 sm:px-4">
        {children}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
