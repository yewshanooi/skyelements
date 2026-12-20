'use client';

import { useRef } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { AuthCard, type AuthMode } from "./AuthCard";

interface AuthDialogProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: AuthMode;
  redirectTo?: string;
  onModeChange?: (mode: AuthMode) => void;
}

export function AuthDialog({
  isOpen,
  onClose,
  defaultMode = 'login',
  redirectTo = '/apps',
  onModeChange,
}: AuthDialogProps) {
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="flex min-h-full items-center justify-center p-4">
            <Dialog.Content
              className="relative w-full max-w-sm animate-in zoom-in-95 duration-200 outline-none"
              aria-describedby={undefined}
              onOpenAutoFocus={() => {
                // The dialog can open from a link, a menu or a redirect without a Dialog.Trigger.
                opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              }}
              onCloseAutoFocus={event => {
                event.preventDefault();
                opener.current?.focus({ preventScroll: true });
              }}
            >
              <Dialog.Title className="sr-only">Account access</Dialog.Title>
              <Dialog.Close
                className="absolute top-4 right-4 z-30 p-1.5 text-muted-foreground hover:text-foreground bg-background/80 hover:bg-background rounded-full transition-colors cursor-pointer shadow-xs"
                aria-label="Close"
                title="Close"
              >
                <X className="w-4 h-4" />
              </Dialog.Close>
              <AuthCard
                key={defaultMode}
                defaultMode={defaultMode}
                redirectTo={redirectTo}
                inDialog
                onModeChange={onModeChange}
              />
            </Dialog.Content>
          </div>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
