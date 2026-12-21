import { useEffect } from "react";

import { $getRoot, HISTORY_MERGE_TAG } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  type ContentEditableElementProps,
  ContentEditable as LexicalContentEditable,
} from "@lexical/react/LexicalContentEditable";

import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "cn";

import { useTranslation } from "@/components/editor/plugins/i18n-plugin";

// Lexical positions the block menu 4px from the left edge.
export const draggableContentPadding = "pl-14 pr-3 md:px-12";

const contentEditableVariants = cva(
  "min-h-full w-full bg-transparent text-sm outline-none",
  {
    variants: {
      variant: {
        default: "px-2.5 py-2",
        toolbar: "px-4 py-4",
        draggable: `${draggableContentPadding} py-4 wrap-anywhere`,
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const placeholderVariants = cva(
  "pointer-events-none absolute text-sm text-muted-foreground select-none",
  {
    variants: {
      variant: {
        default: "start-2.5 top-2",
        toolbar: "start-4 top-4",
        draggable: `inset-x-0 top-4 ${draggableContentPadding}`,
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function ContentEditable({
  variant,
  className,
  placeholder,
  placeholderClassName,
  ...props
}: VariantProps<typeof contentEditableVariants> &
  Omit<ContentEditableElementProps, "editor" | "className"> & {
    className?: string;
    placeholder?: string;
    placeholderClassName?: string;
  }) {
  const [editor] = useLexicalComposerContext();
  const { dir, t } = useTranslation();
  const placeholderText = placeholder ?? t.typeSomething;

  useEffect(() => {
    editor.update(
      () => {
        $getRoot().setDirection(dir);
      },
      { tag: HISTORY_MERGE_TAG },
    );
  }, [editor, dir]);

  return (
    <LexicalContentEditable
      {...props}
      className={cn(contentEditableVariants({ variant }), className)}
      aria-placeholder={placeholderText}
      placeholder={
        <div
          className={cn(placeholderVariants({ variant }), placeholderClassName)}
        >
          {placeholderText}
        </div>
      }
    />
  );
}
