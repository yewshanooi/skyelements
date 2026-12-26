import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { insertCodeBlock } from "@/components/editor/extensions/code";
import { CodeXml as LucideCodeXml } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

export function InsertCodeBlockPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Code block"
            disabled={!isEditable}
            onClick={() => insertCodeBlock(editor)}
          >
            <LucideCodeXml />
          </Button>
        }
      />
      <TooltipContent>Code block</TooltipContent>
    </Tooltip>
  );
}
