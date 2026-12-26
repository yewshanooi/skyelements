import {
  type BuiltinShortcutName,
  type ShortcutName,
  formatShortcut,
} from "@/components/editor/extensions/shortcuts";
import { Keyboard as LucideKeyboard } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitleRow,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/editor/ui/kbd";

type ShortcutRow = {
  name: ShortcutName | BuiltinShortcutName;
  label: string;
};

const SHORTCUT_GROUPS: { group: string; rows: ShortcutRow[] }[] = [
  {
    group: "History",
    rows: [
      { name: "UNDO", label: "Undo" },
      { name: "REDO", label: "Redo" },
    ],
  },
  {
    group: "Formatting",
    rows: [
      { name: "BOLD", label: "Bold" },
      { name: "ITALIC", label: "Italic" },
      { name: "UNDERLINE", label: "Underline" },
      { name: "STRIKETHROUGH", label: "Strikethrough" },
      { name: "INSERT_CODE_BLOCK", label: "Inline code" },
      { name: "SUBSCRIPT", label: "Subscript" },
      { name: "SUPERSCRIPT", label: "Superscript" },
      { name: "LOWERCASE", label: "Lowercase" },
      { name: "UPPERCASE", label: "Uppercase" },
      { name: "CAPITALIZE", label: "Title case" },
      { name: "LEFT_ALIGN", label: "Align left" },
      { name: "CENTER_ALIGN", label: "Align center" },
      { name: "RIGHT_ALIGN", label: "Align right" },
      { name: "JUSTIFY_ALIGN", label: "Justify" },
      { name: "INDENT", label: "Indent" },
      { name: "OUTDENT", label: "Outdent" },
      { name: "CLEAR_FORMATTING", label: "Clear formatting" },
    ],
  },
  {
    group: "Paragraphs & headings",
    rows: [
      { name: "NORMAL", label: "Paragraph" },
      { name: "HEADING1", label: "Heading 1" },
      { name: "HEADING2", label: "Heading 2" },
      { name: "HEADING3", label: "Heading 3" },
      { name: "QUOTE", label: "Quote" },
      { name: "CODE_BLOCK", label: "Code block" },
    ],
  },
  {
    group: "Lists",
    rows: [
      { name: "NUMBERED_LIST", label: "Numbered List" },
      { name: "BULLET_LIST", label: "Bulleted List" },
      { name: "CHECK_LIST", label: "Check List" },
    ],
  },
];

export function ShortcutPlugin() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          title="Keyboard shortcuts"
          aria-label="Keyboard shortcuts"
        >
          <LucideKeyboard />
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[75dvh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[400px]"
      >
        <DialogHeader className="shrink-0 border-b px-4 py-3 sm:px-5 sm:py-3.5">
          <DialogTitleRow>Keyboard shortcuts</DialogTitleRow>
        </DialogHeader>
        <div
          role="region"
          aria-label="Shortcut list"
          tabIndex={0}
          className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 scrollbar-thin sm:p-5"
        >
          {SHORTCUT_GROUPS.map(({ group, rows }) => (
            <section key={group}>
              <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">
                {group}
              </h3>
              <div className="divide-y divide-border rounded-md border">
                {rows.map(({ name, label }) => (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm sm:px-3"
                  >
                    <span>{label}</span>
                    <KbdGroup className="shrink-0">
                      {formatShortcut(name).map((segment, index) => (
                        <Kbd key={index}>{segment}</Kbd>
                      ))}
                    </KbdGroup>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
