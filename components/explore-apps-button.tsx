"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChevronRight, LayoutGrid } from "lucide-react";
export function ExploreAppsButton() {
  return (
    <Button asChild variant="secondary" className="gap-2">
      <Link href="/apps">
        <LayoutGrid className="h-4 w-4" />
        Get started <ChevronRight />
      </Link>
    </Button>
  );
}
