"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutGrid, ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserProfile } from "@/lib/profile";
import { UserNav } from "@/components/user-nav";
import { cn } from "@/lib/utils";
import { MINI_APPS } from "@/components/mini-apps";
import { NavigationBar } from "@/components/navigation-bar";
import { AuthModalProvider, useAuthModal } from "@/components/auth/AuthModalContext";

function MiniAppHeader({ user, activeApp, pathname }: {
  user: UserProfile | null;
  activeApp?: (typeof MINI_APPS)[number];
  pathname: string;
}) {
  return (
    <header className="sticky top-0 z-50 w-full bg-transparent text-foreground transition-colors shrink-0">
      <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6">
        {/* Left: SkyElements Logo & Service Switcher */}
        <div className="flex items-center min-w-0">
          <Link
            href="/"
            className="flex items-center shrink-0 hover:opacity-80 transition-opacity"
            title="Home"
          >
            <Image
              src="/logo/skyelements-green-1.png"
              alt="SkyElements Green 1 Logo"
              width={100}
              height={100}
              className="block h-7 w-7 select-none sm:hidden"
              priority
            />
            <Image
              src="/logo/skyelements.png"
              alt="SkyElements Logo"
              width={160}
              height={37}
              className="hidden h-7 w-auto select-none sm:block"
              priority
            />
          </Link>

          <span className="mx-3 sm:mx-3.5 text-base font-light text-muted-foreground/60 select-none">
            |
          </span>

          {/* App Title / Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 items-center gap-1.5 px-2 -ml-1 rounded-md text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition-colors cursor-pointer select-none truncate"
                title="Switch App"
              >
                {activeApp ? (
                  <>
                    <span className="flex items-center justify-center w-4 h-4 shrink-0 text-sm select-none leading-none">
                      {activeApp.icon("w-3.5 h-3.5")}
                    </span>
                    <span className="text-sm sm:text-base font-semibold tracking-tight text-foreground truncate">
                      {activeApp.name}
                    </span>
                  </>
                ) : (
                  <span className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                    Mini Apps
                  </span>
                )}
                <ChevronsUpDown className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground shrink-0 opacity-70" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" collisionPadding={8} className="w-56 max-w-[calc(100vw-16px)] mt-1">
              <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                Switch App
              </DropdownMenuLabel>
              {MINI_APPS.map((app) => (
                <DropdownMenuItem key={app.id} asChild className="cursor-pointer">
                  <Link
                    href={app.href}
                    className={`flex items-center gap-2.5 w-full ${
                      activeApp?.id === app.id ? "font-semibold bg-accent text-accent-foreground" : ""
                    }`}
                  >
                    <span
                      className={cn(
                        "flex items-center justify-center w-4 h-4 shrink-0 text-sm select-none leading-none",
                        app.id === "skye" && "text-purple-600 dark:text-purple-400"
                      )}
                    >
                      {app.icon("w-3.5 h-3.5")}
                    </span>
                    <span className="flex-1">{app.name}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/apps" className="flex items-center gap-2.5 w-full">
                  <LayoutGrid className="h-4 w-4 shrink-0 !text-muted-foreground group-focus/dropdown-menu-item:!text-muted-foreground group-hover/dropdown-menu-item:!text-muted-foreground" />
                  <span>All Mini Apps</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Right: User Profile Settings */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <UserNav user={user} redirectTo={pathname || "/apps"} />
        </div>
      </div>
    </header>
  );
}

function InnerAppLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoadingUser } = useAuthModal();

  const activeApp = MINI_APPS.find(({ href }) =>
    pathname === href || pathname.startsWith(href + "/")
  );

  // Keep public navigation visible during signed-out redirects.
  if ((!activeApp && pathname !== "/apps") || (!user && !isLoadingUser)) {
    return (
      <div className="min-h-screen flex flex-col">
        <NavigationBar user={user} />
        {children}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-svh w-full overflow-hidden bg-neutral-100/70 dark:bg-[#0c0c0c] text-foreground transition-colors">
      <MiniAppHeader user={user} activeApp={activeApp} pathname={pathname} />
      <div className="flex-1 min-h-0 px-2 sm:px-3 md:px-4 pb-2 sm:pb-3 md:pb-4 flex flex-col overflow-hidden">
        <div
          className="w-full h-full rounded-xl sm:rounded-2xl border border-neutral-200/90 dark:border-neutral-800/80 bg-background shadow-xs overflow-hidden flex flex-col transition-colors"
        >
          <div
            className={cn(
              "flex-1 min-h-0 flex flex-col w-full h-full",
              !activeApp ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden"
            )}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppLayoutShell({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: UserProfile | null;
}) {
  return (
    <AuthModalProvider initialUser={initialUser}>
      <InnerAppLayoutShell>{children}</InnerAppLayoutShell>
    </AuthModalProvider>
  );
}
