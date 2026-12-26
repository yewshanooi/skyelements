import { type ReactNode, useEffect, useMemo, useState } from "react";

import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  COMMAND_PRIORITY_CRITICAL,
  type ElementNode,
  SELECTION_CHANGE_COMMAND,
} from "lexical";

import { getPeerDependencyFromEditor } from "@lexical/extension";
import {
  $isListNode,
  type CheckListExtension,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  type ListExtension,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { $findMatchingParent, mergeRegister } from "@lexical/utils";

import { $getSelectedNode } from "@/components/editor/extensions/format-state";
import {
  Heading1 as LucideHeading1,
  Heading2 as LucideHeading2,
  Heading3 as LucideHeading3,
  List as LucideList,
  ListOrdered as LucideListOrdered,
  ListTodo as LucideListTodo,
  Pilcrow as LucidePilcrow,
  TextQuote as LucideTextQuote,
} from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/editor/ui/combobox";

const BLOCK_TYPES = [
  "paragraph",
  "h1",
  "h2",
  "h3",
  "number",
  "bullet",
  "check",
  "quote",
] as const;

type BlockType = (typeof BLOCK_TYPES)[number];

const BLOCK_ITEMS: Record<
  BlockType,
  { label: string; icon: ReactNode }
> = {
  paragraph: {
    label: "Paragraph",
    icon: <LucidePilcrow className="text-muted-foreground" />,
  },
  h1: {
    label: "Heading 1",
    icon: <LucideHeading1 className="text-muted-foreground" />,
  },
  h2: {
    label: "Heading 2",
    icon: <LucideHeading2 className="text-muted-foreground" />,
  },
  h3: {
    label: "Heading 3",
    icon: <LucideHeading3 className="text-muted-foreground" />,
  },
  number: {
    label: "Numbered List",
    icon: <LucideListOrdered className="text-muted-foreground" />,
  },
  bullet: {
    label: "Bulleted List",
    icon: <LucideList className="text-muted-foreground" />,
  },
  check: {
    label: "Check List",
    icon: <LucideListTodo className="text-muted-foreground" />,
  },
  quote: {
    label: "Quote",
    icon: <LucideTextQuote className="text-muted-foreground" />,
  },
};

function $getBlockType(): BlockType | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return null;
  }
  const node = $getSelectedNode(selection);
  const list = $findMatchingParent(node, $isListNode);
  if (list) {
    return list.getListType();
  }
  const element = $findMatchingParent(
    node,
    (parent): parent is ElementNode =>
      $isElementNode(parent) && !parent.isInline(),
  );
  if ($isHeadingNode(element)) {
    const tag = element.getTag();
    return (BLOCK_TYPES as readonly string[]).includes(tag)
      ? (tag as BlockType)
      : "paragraph";
  }
  return $isQuoteNode(element) ? "quote" : "paragraph";
}

function $createBlockNode(blockType: BlockType) {
  switch (blockType) {
    case "h1":
    case "h2":
    case "h3":
      return $createHeadingNode(blockType);
    case "quote":
      return $createQuoteNode();
    default:
      return $createParagraphNode();
  }
}

function useBlockType(): BlockType {
  const [editor] = useLexicalComposerContext();
  const [blockType, setBlockType] = useState<BlockType>(
    () => editor.getEditorState().read($getBlockType) ?? "paragraph",
  );

  useEffect(() => {
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        const next = editorState.read($getBlockType);
        if (next) {
          setBlockType(next);
        }
      }),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          const next = $getBlockType();
          if (next) {
            setBlockType(next);
          }
          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
    );
  }, [editor]);

  return blockType;
}

export function BlockFormatToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const blockType = useBlockType();
  const isEditable = useLexicalEditable();

  const items = useMemo(() => {
    const hasList =
      getPeerDependencyFromEditor<typeof ListExtension>(
        editor,
        "@lexical/list/List",
      ) !== undefined;
    const hasCheckList =
      getPeerDependencyFromEditor<typeof CheckListExtension>(
        editor,
        "@lexical/list/CheckList",
      ) !== undefined;
    return BLOCK_TYPES.filter((item) => {
      if (item === "number" || item === "bullet") {
        return hasList;
      }
      if (item === "check") {
        return hasCheckList;
      }
      return true;
    });
  }, [editor]);

  return (
    <Combobox
      items={items}
      value={blockType}
      disabled={!isEditable}
      itemToStringLabel={(item) => BLOCK_ITEMS[item].label}
      onValueChange={(value) => {
        if (!value) {
          return;
        }
        editor.update(() => {
          if (!$getSelection()) {
            $getRoot().selectEnd();
          }
        });
        switch (value) {
          case "number":
            editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
            return;
          case "bullet":
            editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
            return;
          case "check":
            editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
            return;
        }
        editor.update(() => {
          const selection = $getSelection() ?? $getRoot().selectEnd();
          $setBlocksType(selection, () => $createBlockNode(value));
        });
      }}
    >
      <ComboboxInput
        aria-label="Format"
        disabled={!isEditable}
        className="h-7 w-48"
      />
      <ComboboxContent>
        <ComboboxEmpty>No matches.</ComboboxEmpty>
        <ComboboxList>
          {(item: BlockType) => {
            const { label, icon } = BLOCK_ITEMS[item];
            return (
              <ComboboxItem key={item} value={item} className="cursor-pointer">
                {icon}
                {label}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
