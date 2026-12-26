import { type ReactNode, useMemo } from "react";

import { $getRoot, $getSelection } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createHeadingNode, type HeadingTagType } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";

import {
  type ComponentPickerItem,
  useComponentPickerItems,
} from "@/components/editor/plugins/component-picker/component-picker-plugin";
import {
  Heading1 as LucideHeading1,
  Heading2 as LucideHeading2,
  Heading3 as LucideHeading3,
} from "lucide-react";

const HEADINGS: {
  tag: HeadingTagType;
  label: string;
  icon: ReactNode;
}[] = [
  {
    tag: "h1",
    label: "Heading 1",
    icon: <LucideHeading1 className="text-muted-foreground" />,
  },
  {
    tag: "h2",
    label: "Heading 2",
    icon: <LucideHeading2 className="text-muted-foreground" />,
  },
  {
    tag: "h3",
    label: "Heading 3",
    icon: <LucideHeading3 className="text-muted-foreground" />,
  },
];

export function HeadingPickerPlugin() {
  const [editor] = useLexicalComposerContext();

  const items = useMemo<ComponentPickerItem[]>(
    () =>
      HEADINGS.map(({ tag, label, icon }) => ({
        value: tag,
        label,
        icon,
        keywords: ["heading", "header", tag],
        onSelect: () =>
          editor.update(() => {
            const selection = $getSelection() ?? $getRoot().selectEnd();
            $setBlocksType(selection, () => $createHeadingNode(tag));
          }),
      })),
    [editor],
  );

  useComponentPickerItems(items);

  return null;
}
