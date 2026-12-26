import { useRef } from "react";

import {
  CONTROL_OR_META,
  configExtension,
  defineExtension,
  isExactShortcutMatch,
} from "lexical";

import { ReactExtension } from "@lexical/react/ReactExtension";
import type { DecoratorComponentProps } from "@lexical/react/ReactPluginHostExtension";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { cn } from "cn";
import { createPortal } from "react-dom";

import {
  CLOSE_FIND_REPLACE_COMMAND,
  FIND_NEXT_COMMAND,
  FIND_PREV_COMMAND,
  FindReplaceExtension,
  REPLACE_ALL_COMMAND,
  REPLACE_CURRENT_COMMAND,
  SET_REPLACE_TERM_COMMAND,
  SET_SEARCH_TERM_COMMAND,
  TOGGLE_CASE_SENSITIVE_COMMAND,
  TOGGLE_REGEX_COMMAND,
} from "@/components/editor/extensions/find-replace";
import {
  CaseSensitive as LucideCaseSensitive,
  ChevronDown as LucideChevronDown,
  ChevronUp as LucideChevronUp,
  Regex as LucideRegex,
  Replace as LucideReplace,
  ReplaceAll as LucideReplaceAll,
  X as LucideX,
} from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/editor/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

function FindReplacePanel({ context }: DecoratorComponentProps) {
  const [editor] = context;
  const isEditable = useLexicalEditable();
  const isOpen = useExtensionSignalValue(FindReplaceExtension, "isOpen");
  const searchTerm = useExtensionSignalValue(
    FindReplaceExtension,
    "searchTerm",
  );
  const replaceTerm = useExtensionSignalValue(
    FindReplaceExtension,
    "replaceTerm",
  );
  const caseSensitive = useExtensionSignalValue(
    FindReplaceExtension,
    "caseSensitive",
  );
  const isRegex = useExtensionSignalValue(FindReplaceExtension, "isRegex");
  const matches = useExtensionSignalValue(FindReplaceExtension, "matches");
  const effectiveIndex = useExtensionSignalValue(
    FindReplaceExtension,
    "effectiveIndex",
  );
  const regexError = useExtensionSignalValue(
    FindReplaceExtension,
    "regexError",
  );
  const findInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) {
    return null;
  }

  const goToNext = () => editor.dispatchCommand(FIND_NEXT_COMMAND, undefined);
  const goToPrevious = () =>
    editor.dispatchCommand(FIND_PREV_COMMAND, undefined);
  const close = () => {
    editor.dispatchCommand(CLOSE_FIND_REPLACE_COMMAND, undefined);
    editor.focus();
  };

  const handlePanelKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (
      isExactShortcutMatch(event, "g", CONTROL_OR_META) ||
      isExactShortcutMatch(event, "g", { ...CONTROL_OR_META, shiftKey: true })
    ) {
      event.preventDefault();
      if (event.shiftKey) {
        goToPrevious();
      } else {
        goToNext();
      }
      return;
    }
    if (
      isExactShortcutMatch(event, "f", CONTROL_OR_META) ||
      isExactShortcutMatch(event, "f", { altKey: true, metaKey: true })
    ) {
      event.preventDefault();
      findInputRef.current?.focus();
    }
  };

  const canNavigate = matches.length > 0;
  const canReplace = isEditable && matches.length > 0;
  const statusLabel = regexError
    ? "Invalid pattern"
    : searchTerm === ""
      ? null
      : matches.length === 0
        ? "No results"
        : `${effectiveIndex + 1} of ${matches.length}`;

  const rootElement = editor.getRootElement();
  const portalTarget =
    rootElement?.parentElement ?? rootElement?.ownerDocument.body ?? null;
  if (!portalTarget) {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-label="Find and replace"
      onKeyDown={handlePanelKeyDown}
      className="absolute end-2 top-2 z-50 flex w-80 flex-col gap-2 rounded-md border bg-popover p-2 text-popover-foreground shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="ps-1 text-sm font-medium">Find and replace</span>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Close find and replace"
                onClick={close}
              >
                <LucideX />
              </Button>
            }
          />
          <TooltipContent>Close find and replace</TooltipContent>
        </Tooltip>
      </div>
      <InputGroup>
        <InputGroupInput
          ref={findInputRef}
          autoFocus
          placeholder="Find"
          aria-label="Find"
          aria-invalid={regexError || undefined}
          value={searchTerm}
          onChange={(event) => {
            editor.dispatchCommand(SET_SEARCH_TERM_COMMAND, event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (event.shiftKey) {
                goToPrevious();
              } else {
                goToNext();
              }
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <Tooltip>
            <TooltipTrigger
              render={
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Match case"
                  aria-pressed={caseSensitive}
                  className={cn(
                    caseSensitive && "bg-accent text-accent-foreground",
                  )}
                  onClick={() => {
                    editor.dispatchCommand(
                      TOGGLE_CASE_SENSITIVE_COMMAND,
                      undefined,
                    );
                  }}
                >
                  <LucideCaseSensitive />
                </InputGroupButton>
              }
            />
            <TooltipContent>Match case</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Use regular expression"
                  aria-pressed={isRegex}
                  className={cn(isRegex && "bg-accent text-accent-foreground")}
                  onClick={() => {
                    editor.dispatchCommand(TOGGLE_REGEX_COMMAND, undefined);
                  }}
                >
                  <LucideRegex />
                </InputGroupButton>
              }
            />
            <TooltipContent>Use regular expression</TooltipContent>
          </Tooltip>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup>
        <InputGroupInput
          placeholder="Replace"
          aria-label="Replace"
          disabled={!isEditable}
          value={replaceTerm}
          onChange={(event) => {
            editor.dispatchCommand(
              SET_REPLACE_TERM_COMMAND,
              event.target.value,
            );
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              editor.dispatchCommand(REPLACE_CURRENT_COMMAND, undefined);
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <Tooltip>
            <TooltipTrigger
              render={
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Replace"
                  disabled={!canReplace}
                  onClick={() => {
                    editor.dispatchCommand(REPLACE_CURRENT_COMMAND, undefined);
                  }}
                >
                  <LucideReplace className="rtl:-scale-x-100" />
                </InputGroupButton>
              }
            />
            <TooltipContent>Replace</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Replace all"
                  disabled={!canReplace}
                  onClick={() => {
                    editor.dispatchCommand(REPLACE_ALL_COMMAND, undefined);
                  }}
                >
                  <LucideReplaceAll className="rtl:-scale-x-100" />
                </InputGroupButton>
              }
            />
            <TooltipContent>Replace all</TooltipContent>
          </Tooltip>
        </InputGroupAddon>
      </InputGroup>
      <div className="flex items-center justify-between gap-2">
        <span
          aria-live="polite"
          className={cn(
            "ps-1 text-xs whitespace-nowrap tabular-nums",
            regexError ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {statusLabel}
        </span>
        <ButtonGroup>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous match"
                  disabled={!canNavigate}
                  onClick={goToPrevious}
                >
                  <LucideChevronUp />
                </Button>
              }
            />
            <TooltipContent>Previous match</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next match"
                  disabled={!canNavigate}
                  onClick={goToNext}
                >
                  <LucideChevronDown />
                </Button>
              }
            />
            <TooltipContent>Next match</TooltipContent>
          </Tooltip>
        </ButtonGroup>
      </div>
    </div>,
    portalTarget,
  );
}

export const ReactFindReplaceExtension = defineExtension({
  name: "@shadcn-editor/react-find-replace",
  dependencies: [
    FindReplaceExtension,
    configExtension(ReactExtension, {
      decorators: [FindReplacePanel],
    }),
  ],
});
