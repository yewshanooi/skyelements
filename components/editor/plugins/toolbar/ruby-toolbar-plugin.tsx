import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { toggleRubyEditor } from "@/components/editor/extensions/ruby";
import { Languages as LucideLanguages } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

export function RubyToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();

  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Ruby annotation"
              disabled={!isEditable}
              onClick={() => {
                toggleRubyEditor(editor);
              }}
            >
              <LucideLanguages />
            </Button>
          }
        />
        <TooltipContent>Ruby annotation</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
