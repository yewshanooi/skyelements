import {
  $getSelection,
  $isRangeSelection,
  $setSelection,
  COMMAND_PRIORITY_LOW,
  FOCUS_COMMAND,
  defineExtension,
} from "lexical";

const TAB_TO_FOCUS_INTERVAL = 100;

export const TabFocusExtension = defineExtension({
  name: "@shadcn-editor/tab-focus",
  register: (editor) => {
    if (typeof window === "undefined") {
      return () => {};
    }

    let lastTabKeyDownTimestamp = -Infinity;
    function trackTab(event: KeyboardEvent) {
      if (event.key === "Tab") {
        lastTabKeyDownTimestamp = event.timeStamp;
      }
    }

    window.addEventListener("keydown", trackTab, true);
    const unregisterFocus = editor.registerCommand(
      FOCUS_COMMAND,
      (event: FocusEvent) => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          if (
            lastTabKeyDownTimestamp + TAB_TO_FOCUS_INTERVAL >
            event.timeStamp
          ) {
            $setSelection(selection.clone());
          }
        }
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );

    return () => {
      window.removeEventListener("keydown", trackTab, true);
      unregisterFocus();
    };
  },
});
