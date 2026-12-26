import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";

import {
  FindReplaceExtension,
  TOGGLE_FIND_REPLACE_COMMAND,
} from "@/components/editor/extensions/find-replace";
import { TextSearch as LucideTextSearch } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { ButtonGroup } from "@/components/editor/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

export function FindReplaceToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const isOpen = useExtensionSignalValue(FindReplaceExtension, "isOpen");

  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Find and replace"
              aria-haspopup="dialog"
              aria-expanded={isOpen}
              onClick={() => {
                editor.dispatchCommand(TOGGLE_FIND_REPLACE_COMMAND, undefined);
              }}
            >
              <LucideTextSearch />
            </Button>
          }
        />
        <TooltipContent>Find and replace</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
