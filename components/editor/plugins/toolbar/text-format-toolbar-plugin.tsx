import type { ReactNode } from "react";

import { FORMAT_TEXT_COMMAND, type TextFormatType } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import {
  Bold as LucideBold,
  CaseLower as LucideCaseLower,
  CaseSensitive as LucideCaseSensitive,
  CaseUpper as LucideCaseUpper,
  Code as LucideCode,
  Highlighter as LucideHighlighter,
  Italic as LucideItalic,
  Strikethrough as LucideStrikethrough,
  Subscript as LucideSubscript,
  Superscript as LucideSuperscript,
  Underline as LucideUnderline,
} from "lucide-react";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/editor/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

const FORMAT_GROUPS: {
  format: TextFormatType;
  label: string;
  icon: ReactNode;
}[][] = [
  [
    {
      format: "bold",
      label: "Bold",
      icon: <LucideBold />,
    },
    {
      format: "italic",
      label: "Italic",
      icon: <LucideItalic />,
    },
    {
      format: "underline",
      label: "Underline",
      icon: <LucideUnderline />,
    },
    {
      format: "strikethrough",
      label: "Strikethrough",
      icon: <LucideStrikethrough />,
    },
  ],
  [
    {
      format: "highlight",
      label: "Highlight",
      icon: <LucideHighlighter />,
    },
    {
      format: "code",
      label: "Inline code",
      icon: <LucideCode />,
    },
  ],
  [
    {
      format: "subscript",
      label: "Subscript",
      icon: <LucideSubscript />,
    },
    {
      format: "superscript",
      label: "Superscript",
      icon: <LucideSuperscript />,
    },
  ],
  [
    {
      format: "uppercase",
      label: "Uppercase",
      icon: <LucideCaseUpper />,
    },
    {
      format: "lowercase",
      label: "Lowercase",
      icon: <LucideCaseLower />,
    },
    {
      format: "capitalize",
      label: "Title case",
      icon: <LucideCaseSensitive />,
    },
  ],
];

function FormatToggleGroup({
  items,
}: {
  items: (typeof FORMAT_GROUPS)[number];
}) {
  const [editor] = useLexicalComposerContext();
  const formats = useFormatStateValue("formats");
  const isEditable = useLexicalEditable();
  return (
    <ToggleGroup
      multiple
      variant="outline"
      size="sm"
      spacing={0}
      disabled={!isEditable}
      value={formats}
      onValueChange={(value) => {
        const next = new Set(value as TextFormatType[]);
        for (const { format } of items) {
          if (next.has(format) !== formats.includes(format)) {
            editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
          }
        }
      }}
    >
      {items.map(({ format, label, icon }) => (
        <Tooltip key={format}>
          <TooltipTrigger
            render={
              <ToggleGroupItem value={format} aria-label={label}>
                {icon}
              </ToggleGroupItem>
            }
          />
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

export function TextFormatToolbarPlugin({
  formats = "all",
}: {
  formats?: "basic" | "advanced" | "all";
}) {
  const groups =
    formats === "basic"
      ? FORMAT_GROUPS.slice(0, 1)
      : formats === "advanced"
        ? FORMAT_GROUPS.slice(1)
        : FORMAT_GROUPS;
  return (
    <>
      {groups.map((items, groupIndex) => (
        <FormatToggleGroup key={groupIndex} items={items} />
      ))}
    </>
  );
}
