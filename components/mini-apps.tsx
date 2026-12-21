import { BarChart3, FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export const MINI_APPS = [
  {
    id: "sales",
    name: "Sales Dashboard",
    icon: (className: string) => (
      <BarChart3
        className={cn(
          "w-3.5 h-3.5 !text-sky-600 dark:!text-sky-400 !stroke-sky-600 dark:!stroke-sky-400 group-focus/dropdown-menu-item:!text-sky-600 dark:group-focus/dropdown-menu-item:!text-sky-400 group-hover/dropdown-menu-item:!text-sky-600 dark:group-hover/dropdown-menu-item:!text-sky-400 group-focus/dropdown-menu-item:!stroke-sky-600 dark:group-focus/dropdown-menu-item:!stroke-sky-400 group-hover/dropdown-menu-item:!stroke-sky-600 dark:group-hover/dropdown-menu-item:!stroke-sky-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "Manage sales, track revenue, and organize orders across channels.",
    tags: ["Analytics", "Multi-view", "PDF Export"],
    href: "/sales",
  },
  {
    id: "notes",
    name: "Notes",
    icon: (className: string) => (
      <FileText
        className={cn(
          "w-3.5 h-3.5 !text-amber-600 dark:!text-amber-400 !stroke-amber-600 dark:!stroke-amber-400 group-focus/dropdown-menu-item:!text-amber-600 dark:group-focus/dropdown-menu-item:!text-amber-400 group-hover/dropdown-menu-item:!text-amber-600 dark:group-hover/dropdown-menu-item:!text-amber-400 group-focus/dropdown-menu-item:!stroke-amber-600 dark:group-focus/dropdown-menu-item:!stroke-amber-400 group-hover/dropdown-menu-item:!text-amber-600 dark:group-hover/dropdown-menu-item:!text-amber-400 group-focus/dropdown-menu-item:!stroke-amber-600 dark:group-focus/dropdown-menu-item:!stroke-amber-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "Note-taking app with markdown editing and clean organization.",
    tags: ["Notes", "Markdown", "Organization"],
    href: "/notes",
  },
  {
    id: "skye",
    name: "Skye",
    icon: (className: string) => (
      <Sparkles
        className={cn(
          "w-3.5 h-3.5 !text-purple-600 dark:!text-purple-400 !stroke-purple-600 dark:!stroke-purple-400 group-focus/dropdown-menu-item:!text-purple-600 dark:group-focus/dropdown-menu-item:!text-purple-400 group-hover/dropdown-menu-item:!text-purple-600 dark:group-hover/dropdown-menu-item:!text-purple-400 group-focus/dropdown-menu-item:!stroke-purple-600 dark:group-focus/dropdown-menu-item:!stroke-purple-400 group-hover/dropdown-menu-item:!stroke-purple-600 dark:group-hover/dropdown-menu-item:!stroke-purple-400 shrink-0",
          className
        )}
      />
    ),
    version: "v1.0.0",
    description: "AI assistant to chat, analyze, and assist across your mini apps.",
    tags: ["Assistant", "Workspace", "Reasoning"],
    href: "/skye",
  },
];

export function findMiniApp(pathname: string) {
  return MINI_APPS.find(({ href }) => pathname === href || pathname.startsWith(href + "/"));
}
