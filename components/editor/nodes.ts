import { CodeHighlightNode, CodeNode } from "@lexical/code-core";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { HorizontalRuleNode } from "@lexical/extension";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import {
  Klass,
  LexicalNode,
  LexicalNodeReplacement,
  ParagraphNode,
  TextNode,
} from "lexical";

import { YouTubeNode } from "@/components/editor/nodes/youtube-node";
import { ImageNode } from "@/components/editor/nodes/image-node";
import { EmojiNode } from "@/components/editor/nodes/emoji-node";
import {
  LayoutContainerNode,
  LayoutItemNode,
} from "@/components/editor/nodes/layout-node";

export const nodes: ReadonlyArray<Klass<LexicalNode> | LexicalNodeReplacement> =
  [
    HeadingNode,
    ParagraphNode,
    TextNode,
    QuoteNode,
    LinkNode,
    AutoLinkNode,
    ListNode,
    ListItemNode,
    CodeNode,
    CodeHighlightNode,
    HorizontalRuleNode,
    EmojiNode,
    ImageNode,
    TableNode,
    TableCellNode,
    TableRowNode,
    LayoutContainerNode,
    LayoutItemNode,
    YouTubeNode,
  ];
