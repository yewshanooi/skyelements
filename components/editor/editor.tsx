"use client";

import { memo, useMemo } from "react";
import { defineExtension, type EditorState, type SerializedEditorState } from "lexical";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { ClipboardDOMImportExtension } from "@lexical/clipboard";
import {
  ClearEditorExtension,
  HorizontalRuleExtension,
  TabIndentationExtension,
} from "@lexical/extension";
import { HashtagExtension } from "@lexical/hashtag";
import { HistoryExtension } from "@lexical/history";
import { CheckListExtension, ListExtension } from "@lexical/list";
import { registerMarkdownShortcuts } from "@lexical/markdown";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { RichTextExtension } from "@lexical/rich-text";
import { TableExtension } from "@lexical/table";

import { AutoLinkExtension } from "@/components/editor/extensions/auto-link";
import { AutocompleteExtension } from "@/components/editor/extensions/autocomplete";
import { CardExtension } from "@/components/editor/extensions/card";
import { CodeExtension } from "@/components/editor/extensions/code";
import { CollapsibleExtension } from "@/components/editor/extensions/collapsible";
import { DateTimeExtension } from "@/components/editor/extensions/datetime";
import { DragDropPasteExtension } from "@/components/editor/extensions/drag-drop-paste";
import { EmojiExtension } from "@/components/editor/extensions/emoji";
import { EquationExtension } from "@/components/editor/extensions/equation";
import { FigmaExtension } from "@/components/editor/extensions/figma";
import { FormatStateExtension } from "@/components/editor/extensions/format-state";
import { ImageExtension } from "@/components/editor/extensions/image";
import { LayoutExtension } from "@/components/editor/extensions/layout";
import { LinkExtension } from "@/components/editor/extensions/link";
import { MentionExtension } from "@/components/editor/extensions/mention";
import { PollExtension } from "@/components/editor/extensions/poll";
import { PullQuoteExtension } from "@/components/editor/extensions/pullquote";
import { RubyExtension } from "@/components/editor/extensions/ruby";
import { ShortcutsExtension } from "@/components/editor/extensions/shortcuts";
import { SpecialTextExtension } from "@/components/editor/extensions/special-text";
import { SpeechToTextExtension } from "@/components/editor/extensions/speech-to-text";
import { TabFocusExtension } from "@/components/editor/extensions/tab-focus";
import { TwitterExtension } from "@/components/editor/extensions/twitter";
import { YouTubeExtension } from "@/components/editor/extensions/youtube";
import { ActivityBar } from "@/components/editor/plugins/activitybar/activitybar-plugin";
import { CountPlugin } from "@/components/editor/plugins/activitybar/count-plugin";
import { ReadOnlyTogglePlugin } from "@/components/editor/plugins/activitybar/read-only-toggle-plugin";
import { ShortcutPlugin } from "@/components/editor/plugins/activitybar/shortcut-plugin";
import { SpeechToTextPlugin } from "@/components/editor/plugins/activitybar/speech-to-text-plugin";
import { AutoEmbedPlugin } from "@/components/editor/plugins/auto-embed-plugin";
import { BlockInsert } from "@/components/editor/plugins/block-insert/block-insert-plugin";
import { InsertCodeBlockPlugin } from "@/components/editor/plugins/block-insert/insert-code-block-plugin";
import { InsertColumnsPlugin } from "@/components/editor/plugins/block-insert/insert-columns-plugin";
import { InsertEmojiPlugin } from "@/components/editor/plugins/block-insert/insert-emoji-plugin";
import { InsertEquationPlugin } from "@/components/editor/plugins/block-insert/insert-equation-plugin";
import { InsertHorizontalRulePlugin } from "@/components/editor/plugins/block-insert/insert-horizontal-rule-plugin";
import { InsertImagePlugin } from "@/components/editor/plugins/block-insert/insert-image-plugin";
import { FindReplaceToolbarPlugin } from "@/components/editor/plugins/toolbar/find-replace-toolbar-plugin";
import { InsertYouTubePlugin } from "@/components/editor/plugins/block-insert/insert-youtube-plugin";
import { InsertFigmaPlugin } from "@/components/editor/plugins/block-insert/insert-figma-plugin";
import { InsertTwitterPlugin } from "@/components/editor/plugins/block-insert/insert-twitter-plugin";
import { InsertTablePlugin } from "@/components/editor/plugins/block-insert/insert-table-plugin";
import { BulletedListPickerPlugin } from "@/components/editor/plugins/component-picker/bulleted-list-picker-plugin";
import { CardPickerPlugin } from "@/components/editor/plugins/component-picker/card-picker-plugin";
import { CheckListPickerPlugin } from "@/components/editor/plugins/component-picker/check-list-picker-plugin";
import { CodePickerPlugin } from "@/components/editor/plugins/component-picker/code-picker-plugin";
import { CollapsiblePickerPlugin } from "@/components/editor/plugins/component-picker/collapsible-picker-plugin";
import { ColumnsPickerPlugin } from "@/components/editor/plugins/component-picker/columns-picker-plugin";
import { ComponentPicker } from "@/components/editor/plugins/component-picker/component-picker-plugin";
import { DateTimePickerPlugin } from "@/components/editor/plugins/component-picker/datetime-picker-plugin";
import { DividerPickerPlugin } from "@/components/editor/plugins/component-picker/divider-picker-plugin";
import { HeadingPickerPlugin } from "@/components/editor/plugins/component-picker/heading-picker-plugin";
import { ImagePickerPlugin } from "@/components/editor/plugins/component-picker/image-picker-plugin";
import { NumberedListPickerPlugin } from "@/components/editor/plugins/component-picker/numbered-list-picker-plugin";
import { ParagraphPickerPlugin } from "@/components/editor/plugins/component-picker/paragraph-picker-plugin";
import { PollPickerPlugin } from "@/components/editor/plugins/component-picker/poll-picker-plugin";
import { PullQuotePickerPlugin } from "@/components/editor/plugins/component-picker/pullquote-picker-plugin";
import { QuotePickerPlugin } from "@/components/editor/plugins/component-picker/quote-picker-plugin";
import { ReviewPickerPlugin } from "@/components/editor/plugins/component-picker/review-picker-plugin";
import { TablePickerPlugin } from "@/components/editor/plugins/component-picker/table-picker-plugin";
import { ContentEditable, draggableContentPadding } from "@/components/editor/plugins/content-editable";
import { ContextMenuPlugin } from "@/components/editor/plugins/context-menu-plugin";
import { ReactFindReplaceExtension } from "@/components/editor/plugins/decorator/find-replace-panel";
import { ReactReviewExtension } from "@/components/editor/plugins/decorator/review-plugin";
import { DraggableBlockPlugin } from "@/components/editor/plugins/draggable-block-plugin";
import { EmojiPickerPlugin } from "@/components/editor/plugins/emoji-picker-plugin";
import { FloatingToolbarPlugin } from "@/components/editor/plugins/floating/floating-toolbar-plugin";
import { LinkEditorPlugin } from "@/components/editor/plugins/floating/link-editor-plugin";
import { RubyEditorPlugin } from "@/components/editor/plugins/floating/ruby-editor-plugin";
import { TableHoverActionsPlugin } from "@/components/editor/plugins/floating/table-hover-actions-plugin";
import { useLanguage } from "@/components/editor/plugins/i18n-plugin";
import { MentionPlugin } from "@/components/editor/plugins/mention-plugin";
import { BlockFormatToolbarPlugin } from "@/components/editor/plugins/toolbar/block-format-toolbar-plugin";
import { ClearToolbarPlugin } from "@/components/editor/plugins/toolbar/clear-toolbar-plugin";
import { ColorToolbarPlugin } from "@/components/editor/plugins/toolbar/color-toolbar-plugin";
import { ElementFormatToolbarPlugin } from "@/components/editor/plugins/toolbar/element-format-toolbar-plugin";
import { FontFamilyToolbarPlugin } from "@/components/editor/plugins/toolbar/font-family-toolbar-plugin";
import { FontSizeToolbarPlugin } from "@/components/editor/plugins/toolbar/font-size-toolbar-plugin";
import { HistoryToolbarPlugin } from "@/components/editor/plugins/toolbar/history-toolbar-plugin";
import { ImportExportToolbarPlugin } from "@/components/editor/plugins/toolbar/import-export-toolbar-plugin";
import { IndentToolbarPlugin } from "@/components/editor/plugins/toolbar/indent-toolbar-plugin";
import { LinkToolbarPlugin } from "@/components/editor/plugins/toolbar/link-toolbar-plugin";
import { RubyToolbarPlugin } from "@/components/editor/plugins/toolbar/ruby-toolbar-plugin";
import { TextFormatToolbarPlugin } from "@/components/editor/plugins/toolbar/text-format-toolbar-plugin";
import { Toolbar } from "@/components/editor/plugins/toolbar/toolbar-plugin";
import { editorTheme } from "@/components/editor/theme";
import { EDITOR_TRANSFORMERS } from "@/components/editor/transformers";
import { TooltipProvider } from "@/components/editor/ui/tooltip";
import { TableOfContentsPlugin } from "@/components/editor/plugins/table-of-contents-plugin";
import { DirectionProvider } from "@/components/editor/ui/direction";

function NoteEditor({
  children,
  editorSerializedState,
  onChange,
}: {
  children: React.ReactNode;
  editorSerializedState?: SerializedEditorState;
  onChange: (state: EditorState) => void;
}) {
  const app = useMemo(
    () =>
      defineExtension({
        name: "@shadcn-editor/editor",
        namespace: "shadcn-editor",
        dependencies: [
          RichTextExtension,
          HistoryExtension,
          TabIndentationExtension,
          ListExtension,
          CheckListExtension,
          HashtagExtension,
          LinkExtension,
          AutoLinkExtension,
          CodeExtension,
          LayoutExtension,
          EmojiExtension,
          EquationExtension,
          TableExtension,
          HorizontalRuleExtension,
          ImageExtension,
          MentionExtension,
          SpecialTextExtension,
          AutocompleteExtension,
          DragDropPasteExtension,
          TabFocusExtension,
          SpeechToTextExtension,
          ShortcutsExtension,
          CardExtension,
          CollapsibleExtension,
          DateTimeExtension,
          PullQuoteExtension,
          ReactReviewExtension,
          PollExtension,
          RubyExtension,
          YouTubeExtension,
          TwitterExtension,
          FigmaExtension,
          FormatStateExtension,
          ReactFindReplaceExtension,
          ClearEditorExtension,
          ClipboardDOMImportExtension,
        ],
        // Let Lexical create its default paragraph for notes saved without blocks.
        $initialEditorState: editorSerializedState?.root.children?.length
          ? JSON.stringify(editorSerializedState)
          : undefined,
        register: (editor) =>
          registerMarkdownShortcuts(editor, EDITOR_TRANSFORMERS),
        theme: editorTheme,
      }),
    [editorSerializedState],
  );

  return (
    <TooltipProvider>
      <LexicalExtensionComposer extension={app} contentEditable={null}>
        <OnChangePlugin ignoreSelectionChange onChange={onChange} />
        <EditorWrapper>
          <Toolbar>
            <FindReplaceToolbarPlugin />
            <HistoryToolbarPlugin />
            <BlockFormatToolbarPlugin />
            <div className="hidden @min-[29rem]:contents group-data-[expanded=true]/tools:contents">
              <FontFamilyToolbarPlugin />
            </div>
            <div className="hidden @min-[36rem]:contents group-data-[expanded=true]/tools:contents">
              <FontSizeToolbarPlugin />
            </div>
            <div className="hidden @min-[40rem]:contents group-data-[expanded=true]/tools:contents">
              <ColorToolbarPlugin />
            </div>
            <div className="hidden @min-[48rem]:contents group-data-[expanded=true]/tools:contents">
              <TextFormatToolbarPlugin formats="basic" />
            </div>
            <div className="hidden @min-[62rem]:contents group-data-[expanded=true]/tools:contents">
              <TextFormatToolbarPlugin formats="advanced" />
            </div>
            <div className="hidden @min-[74rem]:contents group-data-[expanded=true]/tools:contents">
              <ElementFormatToolbarPlugin />
            </div>
            <div className="hidden @min-[78rem]:contents group-data-[expanded=true]/tools:contents">
              <IndentToolbarPlugin />
            </div>
            <div className="hidden group-data-[expanded=true]/tools:contents">
              <BlockInsert className="max-w-full flex-wrap">
                <InsertCodeBlockPlugin />
                <InsertColumnsPlugin />
                <InsertEmojiPlugin />
                <InsertEquationPlugin />
                <InsertHorizontalRulePlugin />
                <InsertImagePlugin />
                <InsertTablePlugin />
                <InsertYouTubePlugin />
                <InsertFigmaPlugin />
                <InsertTwitterPlugin />
              </BlockInsert>
              <ClearToolbarPlugin />
              <ImportExportToolbarPlugin transformers={EDITOR_TRANSFORMERS} />
            </div>
          </Toolbar>
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin md:px-4 md:scrollbar-gutter-stable">
            {/* Match Skye's text column while reserving space for the block handles. */}
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col pt-6 pb-12 md:max-w-[50rem] md:pt-12">
              <TableOfContentsPlugin />
              <div className={draggableContentPadding}>
                {children}
              </div>
              <div className="relative mt-4 min-w-0 flex-1">
                <ContentEditable
                  placeholder="Press / for commands…"
                  placeholderClassName="top-4.5"
                  variant="draggable"
                  className="min-h-[45vh]"
                  aria-label="Note content"
                />
                <DraggableBlockPlugin />
                <FloatingToolbarPlugin>
                  <LinkToolbarPlugin />
                  <RubyToolbarPlugin />
                </FloatingToolbarPlugin>
                <LinkEditorPlugin />
                <RubyEditorPlugin />
                <TableHoverActionsPlugin />
                <EmojiPickerPlugin />
                <MentionPlugin />
                <AutoEmbedPlugin />
                <ContextMenuPlugin />
                <ComponentPicker>
                  <ParagraphPickerPlugin />
                  <HeadingPickerPlugin />
                  <TablePickerPlugin />
                  <NumberedListPickerPlugin />
                  <BulletedListPickerPlugin />
                  <CheckListPickerPlugin />
                  <QuotePickerPlugin />
                  <CodePickerPlugin />
                  <DividerPickerPlugin />
                  <ColumnsPickerPlugin />
                  <ImagePickerPlugin />
                  <CardPickerPlugin />
                  <CollapsiblePickerPlugin />
                  <DateTimePickerPlugin />
                  <PullQuotePickerPlugin />
                  <ReviewPickerPlugin />
                  <PollPickerPlugin />
                </ComponentPicker>
              </div>
            </div>
          </div>
          <ActivityBar className="border-border bg-muted/20">
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
              <CountPlugin />
            </div>
            <div className="ms-auto flex items-center gap-1 sm:gap-3">
              <SpeechToTextPlugin />
              <ReadOnlyTogglePlugin />
              <ShortcutPlugin />
            </div>
          </ActivityBar>
        </EditorWrapper>
      </LexicalExtensionComposer>
    </TooltipProvider>
  );
}

export const Editor = memo(NoteEditor);

function EditorWrapper({ children }: { children: React.ReactNode }) {
  const { language, dir } = useLanguage();
  return (
    <DirectionProvider direction={dir}>
      <div
        dir={dir}
        lang={language}
        className="relative flex h-full min-w-0 flex-col"
      >
        {children}
      </div>
    </DirectionProvider>
  );
}
