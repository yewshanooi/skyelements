import type { ReactNode } from "react";

import { type ElementFormatType, FORMAT_ELEMENT_COMMAND } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import {
  AlignCenter as LucideAlignCenter,
  AlignJustify as LucideAlignJustify,
  AlignLeft as LucideAlignLeft,
  AlignRight as LucideAlignRight,
  PilcrowLeft as LucidePilcrowLeft,
  PilcrowRight as LucidePilcrowRight,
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

type AlignItem = {
  value: Exclude<ElementFormatType, "">;
  label: string;
  icon: ReactNode;
};

function AlignToggleGroup({ items }: { items: AlignItem[] }) {
  const [editor] = useLexicalComposerContext();
  const elementFormat = useFormatStateValue("elementFormat");
  const isEditable = useLexicalEditable();
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      spacing={0}
      disabled={!isEditable}
      value={[elementFormat]}
      onValueChange={(value) => {
        const next = value[0] as Exclude<ElementFormatType, ""> | undefined;
        if (next) {
          editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, next);
        }
      }}
    >
      {items.map(({ value, label, icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger
            render={
              <ToggleGroupItem value={value} aria-label={label}>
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

export function ElementFormatToolbarPlugin({
  formats = "all",
}: {
  formats?: "basic" | "all";
}) {
  const alignGroups: AlignItem[][] = [
    [
      {
        value: "left",
        icon: <LucideAlignLeft />,
        label: "Align left",
      },
      {
        value: "center",
        icon: <LucideAlignCenter />,
        label: "Align center",
      },
      {
        value: "right",
        icon: <LucideAlignRight />,
        label: "Align right",
      },
      {
        value: "justify",
        icon: <LucideAlignJustify />,
        label: "Justify",
      },
    ],
    [
      {
        value: "start",
        icon: <LucidePilcrowLeft />,
        label: "Align start",
      },
      {
        value: "end",
        icon: <LucidePilcrowRight />,
        label: "Align end",
      },
    ],
  ];

  const groups = formats === "basic" ? alignGroups.slice(0, 1) : alignGroups;

  return (
    <>
      {groups.map((items, groupIndex) => (
        <AlignToggleGroup key={groupIndex} items={items} />
      ))}
    </>
  );
}
