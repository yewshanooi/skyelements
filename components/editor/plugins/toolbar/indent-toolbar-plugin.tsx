import { INDENT_CONTENT_COMMAND, OUTDENT_CONTENT_COMMAND } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import { useTranslation } from "@/components/editor/plugins/i18n-plugin";
import {
  IndentDecrease as LucideIndentDecrease,
  IndentIncrease as LucideIndentIncrease,
} from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

export function IndentToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const indent = useFormatStateValue("indent");
  const isEditable = useLexicalEditable();

  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t.outdent}
              disabled={!isEditable || indent === 0}
              onClick={() => {
                editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
              }}
            >
              <LucideIndentDecrease className="rtl:-scale-x-100" />
            </Button>
          }
        />
        <TooltipContent>{t.outdent}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t.indent}
              disabled={!isEditable}
              onClick={() => {
                editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
              }}
            >
              <LucideIndentIncrease className="rtl:-scale-x-100" />
            </Button>
          }
        />
        <TooltipContent>{t.indent}</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
