import { useEffect, useRef, useState } from "react";

import {
  $createParagraphNode,
  $createTextNode,
  $getNearestNodeFromDOMNode,
  $isElementNode,
} from "lexical";

import { $isCodeNode } from "@lexical/code-core";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { DraggableBlockPlugin_EXPERIMENTAL } from "@lexical/react/LexicalDraggableBlockPlugin";

import { cn } from "cn";

import {
  GripVertical as LucideGripVertical,
  Plus as LucidePlus,
} from "lucide-react";

import { draggableContentPadding } from "./content-editable";

const DRAGGABLE_BLOCK_MENU_CLASSNAME = "draggable-block-menu";

function isOnMenu(element: HTMLElement): boolean {
  return !!element.closest(`.${DRAGGABLE_BLOCK_MENU_CLASSNAME}`);
}

export function DraggableBlockPlugin() {
  const [editor] = useLexicalComposerContext();
  const menuRef = useRef<HTMLDivElement>(null);
  const targetLineRef = useRef<HTMLDivElement>(null);
  const [draggableElement, setDraggableElement] = useState<HTMLElement | null>(
    null,
  );
  const [anchorElem, setAnchorElem] = useState<HTMLElement | null>(null);

  useEffect(() => {
    return editor.registerRootListener((rootElement) => {
      setAnchorElem(rootElement?.parentElement ?? null);
    });
  }, [editor]);

  if (!anchorElem) {
    return null;
  }

  function insertSlashBlock(event: React.MouseEvent) {
    if (!draggableElement) {
      return;
    }
    editor.update(() => {
      const node = $getNearestNodeFromDOMNode(draggableElement);
      if (!node) {
        return;
      }
      if ($isElementNode(node) && !$isCodeNode(node)) {
        const textContent = node.getTextContent();
        const needsSpace = textContent !== "" && !/\s$/.test(textContent);
        node.selectEnd().insertText(needsSpace ? " /" : "/");
        return;
      }
      const paragraph = $createParagraphNode();
      const textNode = $createTextNode("/");
      paragraph.append(textNode);
      if (event.altKey || event.ctrlKey) {
        node.insertBefore(paragraph);
      } else {
        node.insertAfter(paragraph);
      }
      textNode.selectEnd();
    });
    editor.focus();
  }

  return (
    <DraggableBlockPlugin_EXPERIMENTAL
      anchorElem={anchorElem}
      menuRef={menuRef}
      targetLineRef={targetLineRef}
      menuComponent={
        <div
          ref={menuRef}
          className={cn(
            DRAGGABLE_BLOCK_MENU_CLASSNAME,
            // Lexical measures the menu before clearing its inline display: none.
            "absolute top-0 left-0 flex! w-max cursor-grab items-center rounded-md p-px opacity-0 will-change-transform active:cursor-grabbing",
            !draggableElement && "invisible",
          )}
        >
          <button
            type="button"
            title="Click to open block menu"
            className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground md:size-5"
            onMouseDown={(event) => event.preventDefault()}
            onClick={insertSlashBlock}
          >
            <LucidePlus className="size-4" />
          </button>
          <div className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground md:size-5">
            <LucideGripVertical className="size-4" />
          </div>
        </div>
      }
      // Undo Lexical's fixed 24px inset and inline width, keeping its vertical positioning.
      targetLineComponent={
        <div
          ref={targetLineRef}
          className={cn(
            "pointer-events-none absolute top-0 -left-[24px] w-full! opacity-0 will-change-transform",
            draggableContentPadding,
          )}
        >
          <div className="h-1 rounded-full bg-primary/50" />
        </div>
      }
      isOnMenu={isOnMenu}
      onElementChanged={setDraggableElement}
    />
  );
}
