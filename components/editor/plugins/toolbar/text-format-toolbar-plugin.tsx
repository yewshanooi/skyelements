import type { ReactNode } from "react";

import { FORMAT_TEXT_COMMAND, type TextFormatType } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import type { Locale } from "@/components/editor/locales";
import { useTranslation } from "@/components/editor/plugins/i18n-plugin";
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
  labelKey: keyof Locale;
  icon: ReactNode;
}[][] = [
  [
    {
      format: "bold",
      labelKey: "bold",
      icon: <LucideBold />,
    },
    {
      format: "italic",
      labelKey: "italic",
      icon: <LucideItalic />,
    },
    {
      format: "underline",
      labelKey: "underline",
      icon: <LucideUnderline />,
    },
    {
      format: "strikethrough",
      labelKey: "strikethrough",
      icon: <LucideStrikethrough />,
    },
  ],
  [
    {
      format: "highlight",
      labelKey: "highlight",
      icon: <LucideHighlighter />,
    },
    {
      format: "code",
      labelKey: "inlineCode",
      icon: <LucideCode />,
    },
  ],
  [
    {
      format: "subscript",
      labelKey: "subscript",
      icon: <LucideSubscript />,
    },
    {
      format: "superscript",
      labelKey: "superscript",
      icon: <LucideSuperscript />,
    },
  ],
  [
    {
      format: "uppercase",
      labelKey: "uppercase",
      icon: <LucideCaseUpper />,
    },
    {
      format: "lowercase",
      labelKey: "lowercase",
      icon: <LucideCaseLower />,
    },
    {
      format: "capitalize",
      labelKey: "titleCase",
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
  const { t } = useTranslation();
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
      {items.map(({ format, labelKey, icon }) => (
        <Tooltip key={format}>
          <TooltipTrigger
            render={
              <ToggleGroupItem value={format} aria-label={t[labelKey]}>
                {icon}
              </ToggleGroupItem>
            }
          />
          <TooltipContent>{t[labelKey]}</TooltipContent>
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
