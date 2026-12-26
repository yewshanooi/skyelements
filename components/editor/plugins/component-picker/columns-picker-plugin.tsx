import { type ReactNode, useMemo } from "react";

import { $getRoot, $getSelection } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

import { INSERT_LAYOUT_COMMAND } from "@/components/editor/extensions/layout";
import {
  type ComponentPickerItem,
  useComponentPickerItems,
} from "@/components/editor/plugins/component-picker/component-picker-plugin";
import {
  Columns2 as LucideColumns2,
  Columns3 as LucideColumns3,
  RectangleVertical as LucideRectangleVertical,
} from "lucide-react";

const COLUMN_ITEMS: {
  value: string;
  label: string;
  icon: ReactNode;
  templateColumns: string;
}[] = [
  {
    value: "columns-one",
    label: "One column",
    icon: <LucideRectangleVertical className="text-muted-foreground" />,
    templateColumns: "1fr",
  },
  {
    value: "columns-two",
    label: "Two columns",
    icon: <LucideColumns2 className="text-muted-foreground" />,
    templateColumns: "1fr 1fr",
  },
  {
    value: "columns-three",
    label: "Three columns",
    icon: <LucideColumns3 className="text-muted-foreground" />,
    templateColumns: "1fr 1fr 1fr",
  },
];

export function ColumnsPickerPlugin() {
  const [editor] = useLexicalComposerContext();

  const items = useMemo<ComponentPickerItem[]>(
    () =>
      COLUMN_ITEMS.map(({ value, label, icon, templateColumns }) => ({
        value,
        label,
        icon,
        keywords: ["columns", "layout", "grid"],
        onSelect: () => {
          editor.update(() => {
            if (!$getSelection()) {
              $getRoot().selectEnd();
            }
          });
          editor.dispatchCommand(INSERT_LAYOUT_COMMAND, templateColumns);
        },
      })),
    [editor],
  );

  useComponentPickerItems(items);

  return null;
}
