import { useState } from "react";

import { $getRoot, $getSelection } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";
import { $patchStyleText } from "@lexical/selection";

import {
  DEFAULT_FONT_SIZE,
  useFormatStateValue,
} from "@/components/editor/extensions/format-state";
import { useTranslation } from "@/components/editor/plugins/i18n-plugin";
import { Minus as LucideMinus, Plus as LucidePlus } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import { Input } from "@/components/editor/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

const MIN_FONT_SIZE = 8;
const MAX_FONT_SIZE = 72;

export function FontSizeToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const fontSize = useFormatStateValue("fontSize");
  const isEditable = useLexicalEditable();
  const currentSize = Number.parseInt(fontSize, 10) || DEFAULT_FONT_SIZE;
  const [draft, setDraft] = useState<string | null>(null);
  const inputValue = draft ?? String(currentSize);

  const updateFontSize = (size: number) => {
    const next = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size));
    editor.update(() => {
      const selection = $getSelection() ?? $getRoot().selectEnd();
      $patchStyleText(selection, { "font-size": `${next}px` });
    });
  };

  const commitInput = () => {
    const parsed = Number.parseInt(inputValue, 10);
    setDraft(null);
    if (draft !== null && !Number.isNaN(parsed)) updateFontSize(parsed);
  };

  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t.decreaseFontSize}
              disabled={!isEditable || currentSize <= MIN_FONT_SIZE}
              onClick={() => {
                updateFontSize(currentSize - 2);
              }}
            >
              <LucideMinus />
            </Button>
          }
        />
        <TooltipContent>{t.decreaseFontSize}</TooltipContent>
      </Tooltip>
      <Input
        inputMode="numeric"
        aria-label={t.fontSizeTitle}
        disabled={!isEditable}
        value={inputValue}
        className="h-7 w-11 px-1 text-center md:text-[0.8rem]"
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={commitInput}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commitInput();
          } else if (event.key === "Escape") {
            setDraft(null);
          }
        }}
      />
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t.increaseFontSize}
              disabled={!isEditable || currentSize >= MAX_FONT_SIZE}
              onClick={() => {
                updateFontSize(currentSize + 2);
              }}
            >
              <LucidePlus />
            </Button>
          }
        />
        <TooltipContent>{t.increaseFontSize}</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
