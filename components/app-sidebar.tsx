"use client";

import * as React from "react";
import { useState } from "react";
import {
  Bot,
  StickyNote,
  MoreHorizontal,
  Trash2,
  Plus,
  Pin,
  PinOff,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogMedia,
} from "@/components/ui/alert-dialog";

interface AppSidebarProps {
  kind: "chat" | "note";
  items: readonly { id: string; title: string; is_pinned: boolean; updated_at: string }[];
  activeId: string | null;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void | Promise<void>;
}

export function AppSidebar({
  kind, items, activeId, onNew, onSelect, onDelete, onTogglePin,
}: AppSidebarProps) {
  const isChat = kind === "chat";
  const addLabel = isChat ? "New chat" : "Add a note";
  const { isMobile } = useSidebar();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  // Keep the title visible while the dialog animates out after deletion.
  const [deleteTitle, setDeleteTitle] = useState("");

  const pendingDelete = items.find(item => item.id === pendingDeleteId);

  return (
    <>
      <Sidebar variant="sidebar" className="absolute h-full">
        <SidebarContent>
          <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel>{isChat ? "Chats" : "Notes"}</SidebarGroupLabel>
            <SidebarGroupAction title={addLabel} onClick={onNew}>
              <Plus /> <span className="sr-only">{addLabel}</span>
            </SidebarGroupAction>
            <SidebarMenu>
              {items.length === 0 ? (
                <SidebarMenuItem>
                  <SidebarMenuButton disabled>
                    <span className="text-muted-foreground text-xs">Your {kind}s will show up here.</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : (
                items.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={activeId === item.id}
                      onClick={() => onSelect(item.id)}
                    >
                      {isChat ? <Bot /> : <StickyNote className="h-4 w-4" />}
                      <span>{item.title || `New ${kind}`}</span>
                    </SidebarMenuButton>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <SidebarMenuAction showOnHover={!item.is_pinned} className="group/action">
                          {item.is_pinned ? (
                            <>
                              <Pin className="h-4 w-4 text-muted-foreground group-hover/menu-item:hidden group-data-[state=open]/action:hidden" />
                              <MoreHorizontal className="h-4 w-4 hidden group-hover/menu-item:block group-data-[state=open]/action:block" />
                            </>
                          ) : (
                            <MoreHorizontal />
                          )}
                          <span className="sr-only">More actions for {item.title || `New ${kind}`}</span>
                        </SidebarMenuAction>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        className="w-48"
                        side={isMobile ? "bottom" : "right"}
                        align={isMobile ? "end" : "start"}
                      >
                        <DropdownMenuItem
                          className="cursor-pointer"
                          onClick={() => onTogglePin(item.id, item.is_pinned)}
                        >
                          {item.is_pinned ? <PinOff /> : <Pin />}
                          <span>{item.is_pinned ? "Unpin" : "Pin"}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="cursor-pointer"
                          variant="destructive"
                          onClick={() => {
                            setDeleteTitle(item.title || `New ${kind}`);
                            setPendingDeleteId(item.id);
                          }}
                        >
                          <Trash2 className="text-muted-foreground" />
                          <span>Delete</span>
                        </DropdownMenuItem>
                        {isChat && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                              Skye is AI and can make mistakes.
                            </DropdownMenuLabel>
                          </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                          {new Date(item.updated_at).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </DropdownMenuLabel>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete {kind}?</AlertDialogTitle>
            <AlertDialogDescription>
              Deleting <strong className="break-all">{deleteTitle}</strong> is permanent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDelete) {
                  onDelete(pendingDelete.id);
                  setPendingDeleteId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
