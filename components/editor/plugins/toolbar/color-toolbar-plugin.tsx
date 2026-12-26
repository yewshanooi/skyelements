import { useRef, useState, type ReactNode } from "react";
import {
  $getRoot,
  $getSelection,
  $setSelection,
  type BaseSelection,
  SKIP_DOM_SELECTION_TAG,
} from "lexical";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";
import { $patchStyleText } from "@lexical/selection";
import { HexColorPicker } from "react-colorful";
import {
  Baseline as LucideBaseline,
  Check,
  PaintBucket as LucidePaintBucket,
  Pipette,
  RotateCcw,
} from "lucide-react";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import { Button as ToolbarButton } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitleRow,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const PRESETS = [
  "#000000", "#64748b", "#ffffff", "#ef4444", "#f97316",
  "#facc15", "#22c55e", "#0ea5e9", "#8b5cf6", "#ec4899",
];

function ScreenColorButton({ onPick }: { onPick: (hex: string) => void }) {
  const { EyeDropper } = globalThis as typeof globalThis & {
    EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> };
  };
  if (!EyeDropper) return null;

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
      aria-label="Pick a color from the screen"
      title="Pick a color from the screen"
      onClick={async () => {
        const picked = await new EyeDropper().open().catch(() => null);
        if (picked) onPick(picked.sRGBHex);
      }}
    >
      <Pipette />
    </Button>
  );
}

function ColorPicker({
  property,
  label,
  icon,
}: {
  property: "color" | "background-color";
  label: string;
  icon: ReactNode;
}) {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const color = useFormatStateValue(
    property === "color" ? "color" : "backgroundColor",
  );
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("#000000");
  const savedSelection = useRef<BaseSelection | null>(null);
  const valid = HEX_COLOR.test(draft);

  function openPicker() {
    savedSelection.current = editor.getEditorState().read(() =>
      $getSelection()?.clone() ?? null,
    );
    setDraft(HEX_COLOR.test(color) ? color : "#000000");
    setOpen(true);
  }

  function applyColor(value: string | null) {
    if (!editor.isEditable()) return;
    const selection = savedSelection.current;
    // Keep focus in the modal until Radix releases its focus trap.
    editor.update(
      () => {
        if (selection) $setSelection(selection);
        $patchStyleText($getSelection() ?? $getRoot().selectEnd(), {
          [property]: value,
        });
      },
      { tag: SKIP_DOM_SELECTION_TAG },
    );
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <ToolbarButton
              variant="outline"
              size="icon-sm"
              className="cursor-pointer"
              aria-label={label}
              aria-haspopup="dialog"
              aria-expanded={open}
              disabled={!isEditable}
              onMouseDown={(event) => event.preventDefault()}
              onClick={openPicker}
            >
              {icon}
            </ToolbarButton>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-h-[90dvh] w-[calc(100%-1rem)] gap-0 overflow-y-auto p-0 sm:max-w-[400px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          editor.focus();
        }}
      >
        <DialogHeader className="border-b px-4 py-3 sm:px-5 sm:py-3.5">
          <DialogTitleRow>{label}</DialogTitleRow>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-3.5 p-4 sm:p-5">
          <HexColorPicker
            className="editor-color-picker gap-3.5"
            style={{ width: "100%", height: 184 }}
            color={valid ? draft : "#000000"}
            onChange={setDraft}
          />
          <div className="grid grid-cols-5 gap-2 min-[360px]:grid-cols-10">
            {PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                className="flex h-7 cursor-pointer items-center justify-center rounded-md border border-foreground/15 hover:ring-2 hover:ring-ring"
                style={{ backgroundColor: hex }}
                aria-label={hex}
                onClick={() => setDraft(hex)}
                aria-pressed={draft.toLowerCase() === hex}
              >
                {draft.toLowerCase() === hex && (
                  <Check className="size-3.5 text-white mix-blend-difference" />
                )}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 border-t pt-3 text-xs text-muted-foreground min-[360px]:gap-2">
            <span
              className="size-7 shrink-0 rounded-md border"
              style={{ backgroundColor: valid ? draft : "transparent" }}
            />
            <span className="hidden font-medium min-[360px]:inline">Hex</span>
            <Input
              aria-label="Hex color"
              className="h-7 flex-1 rounded-md font-mono text-xs md:text-xs"
              value={draft}
              aria-invalid={!valid}
              placeholder="#000000"
              onChange={(event) => {
                const hex = event.target.value.trim().replace(/^#/, "");
                setDraft("#" + hex);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && valid) applyColor(draft);
              }}
            />
            <ScreenColorButton onPick={setDraft} />
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => applyColor(null)}
            >
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
          </div>
        </div>
        <DialogFooter className="m-0 flex-row items-center justify-end gap-2 border-t bg-muted/50 px-4 py-2.5 sm:px-5 sm:py-3">
          <DialogClose asChild>
            <Button variant="outline" size="sm">Cancel</Button>
          </DialogClose>
          <Button size="sm" disabled={!valid || !isEditable} onClick={() => applyColor(draft)}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ColorToolbarPlugin() {
  return (
    <ButtonGroup>
      <ColorPicker
        property="color"
        label="Text color"
        icon={<LucideBaseline />}
      />
      <ColorPicker
        property="background-color"
        label="Background color"
        icon={<LucidePaintBucket />}
      />
    </ButtonGroup>
  );
}
