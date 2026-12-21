import { useEffect, useRef, useState } from "react";

import { type NodeKey, registerEventListener } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  TableOfContentsPlugin as LexicalTableOfContentsPlugin,
  type TableOfContentsEntry,
} from "@lexical/react/LexicalTableOfContentsPlugin";
import type { HeadingTagType } from "@lexical/rich-text";

import { cn } from "cn";

import { useTranslation } from "@/components/editor/plugins/i18n-plugin";

const INDENTS: Partial<Record<HeadingTagType, string>> = {
  h2: "ps-5",
  h3: "ps-8",
  h4: "ps-8",
  h5: "ps-8",
  h6: "ps-8",
};

function getScrollParent(element: HTMLElement | null): HTMLElement | null {
  let current = element?.parentElement ?? null;
  while (current) {
    const { overflowY } = getComputedStyle(current);
    if (overflowY === "auto" || overflowY === "scroll") {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

function TableOfContentsList({
  tableOfContents,
}: {
  tableOfContents: TableOfContentsEntry[];
}) {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const [selectedKey, setSelectedKey] = useState<NodeKey>("");
  const suppressTrackingUntil = useRef(0);

  const scrollToNode = (key: NodeKey) => {
    editor.read("latest", () => {
      const domElement = editor.getElementByKey(key);
      if (domElement === null) {
        return;
      }
      suppressTrackingUntil.current = performance.now() + 1000;
      const scroller = getScrollParent(editor.getRootElement());
      if (scroller === null) {
        domElement.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        const top =
          domElement.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top +
          scroller.scrollTop -
          56;
        scroller.scrollTo({ top, behavior: "smooth" });
      }
      setSelectedKey(key);
    });
  };

  useEffect(() => {
    const rootElement = editor.getRootElement();
    const scroller = getScrollParent(rootElement);
    if (rootElement === null) {
      return;
    }

    let timerId: ReturnType<typeof setTimeout>;

    const updateSelection = () => {
      if (performance.now() < suppressTrackingUntil.current) {
        return;
      }
      const topBoundary =
        (scroller ?? rootElement).getBoundingClientRect().top + 56;
      let nextKey = tableOfContents[0]?.[0] ?? "";
      for (const [key] of tableOfContents) {
        const heading = editor.getElementByKey(key);
        if (heading === null) {
          continue;
        }
        if (heading.getBoundingClientRect().top <= topBoundary) {
          nextKey = key;
        } else {
          break;
        }
      }
      setSelectedKey(nextKey);
    };

    updateSelection();
    const onScroll = () => {
      clearTimeout(timerId);
      timerId = setTimeout(updateSelection, 50);
    };

    return registerEventListener(scroller ?? document, "scroll", onScroll);
  }, [editor, tableOfContents]);

  if (tableOfContents.length === 0) {
    return null;
  }

  return (
    <details className="border-b px-4 py-2 text-sm">
      <summary className="cursor-pointer text-muted-foreground">
        {t.tableOfContents}
      </summary>
      <nav
        aria-label={t.tableOfContents}
        className="mt-2 max-h-52 overflow-y-auto"
      >
        {tableOfContents.map(([key, text, tag]) => (
          <button
            type="button"
            key={key}
            aria-current={selectedKey === key ? "location" : undefined}
            className={cn(
              "block w-full truncate rounded-md px-2 py-1 text-start hover:bg-muted aria-current:bg-muted",
              INDENTS[tag],
            )}
            onClick={() => scrollToNode(key)}
          >
            {text}
          </button>
        ))}
      </nav>
    </details>
  );
}

export function TableOfContentsPlugin() {
  return (
    <LexicalTableOfContentsPlugin>
      {(tableOfContents) => (
        <TableOfContentsList tableOfContents={tableOfContents} />
      )}
    </LexicalTableOfContentsPlugin>
  );
}
