import { $getRoot, $getSelection, type LexicalEditor } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { INSERT_LAYOUT_COMMAND } from "@/components/editor/extensions/layout";
import { Columns2 as LucideColumns2 } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/editor/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

type ColumnOption = {
  value: string;
  label: string;
  templateColumns: string;
};

const COLUMN_OPTIONS: ColumnOption[] = [
  { value: "one", label: "One column", templateColumns: "1fr" },
  { value: "two", label: "Two columns", templateColumns: "1fr 1fr" },
  { value: "three", label: "Three columns", templateColumns: "1fr 1fr 1fr" },
];

function insertColumns(editor: LexicalEditor, value: string) {
  const option = COLUMN_OPTIONS.find((candidate) => candidate.value === value);
  if (!option) {
    return;
  }
  editor.update(() => {
    if (!$getSelection()) {
      $getRoot().selectEnd();
    }
  });
  editor.dispatchCommand(INSERT_LAYOUT_COMMAND, option.templateColumns);
}

export function InsertColumnsPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Columns"
                  disabled={!isEditable}
                >
                  <LucideColumns2 />
                </Button>
              }
            />
          }
        />
        <TooltipContent>Columns</TooltipContent>
      </Tooltip>
      <DropdownMenuContent>
        {COLUMN_OPTIONS.map(({ value, label }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => insertColumns(editor, value)}
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
