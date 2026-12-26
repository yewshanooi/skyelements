import { $getRoot, $getSelection } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";
import { $patchStyleText } from "@lexical/selection";

import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/editor/ui/combobox";

const FONT_FAMILIES = [
  "Arial",
  "Courier New",
  "Georgia",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
];

export function FontFamilyToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const fontFamily = useFormatStateValue("fontFamily");
  const isEditable = useLexicalEditable();

  return (
    <Combobox
      items={FONT_FAMILIES}
      value={fontFamily || FONT_FAMILIES[0]}
      disabled={!isEditable}
      onValueChange={(value) => {
        if (!value) {
          return;
        }
        editor.update(() => {
          const selection = $getSelection() ?? $getRoot().selectEnd();
          $patchStyleText(selection, { "font-family": value });
        });
      }}
    >
      <ComboboxInput
        aria-label="Font"
        disabled={!isEditable}
        className="h-7 w-44"
      />
      <ComboboxContent>
        <ComboboxEmpty>No matches.</ComboboxEmpty>
        <ComboboxList>
          {(family: string) => (
            <ComboboxItem key={family} value={family} className="cursor-pointer">
              <span style={{ fontFamily: family }}>{family}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
