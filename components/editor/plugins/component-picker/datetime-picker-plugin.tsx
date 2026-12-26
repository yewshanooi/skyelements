import { type ReactNode, useMemo } from "react";

import { $getRoot, $getSelection, type LexicalEditor } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

import { addDays } from "date-fns";

import { INSERT_DATETIME_COMMAND } from "@/components/editor/extensions/datetime";
import {
  type ComponentPickerItem,
  useComponentPickerItems,
} from "@/components/editor/plugins/component-picker/component-picker-plugin";
import {
  CalendarCheck as LucideCalendarCheck,
  CalendarDays as LucideCalendarDays,
  CalendarMinus as LucideCalendarMinus,
  CalendarPlus as LucideCalendarPlus,
} from "lucide-react";

const DATETIME_ITEMS: {
  value: string;
  label: string;
  icon: ReactNode;
  offsetDays: number;
  keywords: string[];
}[] = [
  {
    value: "datetime",
    label: "Date & time",
    icon: <LucideCalendarDays className="text-muted-foreground" />,
    offsetDays: 0,
    keywords: ["date", "time", "datetime", "calendar"],
  },
  {
    value: "datetime-today",
    label: "Today",
    icon: <LucideCalendarCheck className="text-muted-foreground" />,
    offsetDays: 0,
    keywords: ["today", "date", "now"],
  },
  {
    value: "datetime-tomorrow",
    label: "Tomorrow",
    icon: <LucideCalendarPlus className="text-muted-foreground" />,
    offsetDays: 1,
    keywords: ["tomorrow", "date"],
  },
  {
    value: "datetime-yesterday",
    label: "Yesterday",
    icon: <LucideCalendarMinus className="text-muted-foreground" />,
    offsetDays: -1,
    keywords: ["yesterday", "date"],
  },
];

function insertDateTime(editor: LexicalEditor, offsetDays: number) {
  editor.update(() => {
    if (!$getSelection()) {
      $getRoot().selectEnd();
    }
  });
  const date = addDays(new Date(), offsetDays);
  date.setHours(0, 0, 0, 0);
  editor.dispatchCommand(INSERT_DATETIME_COMMAND, { dateTime: date });
}

export function DateTimePickerPlugin() {
  const [editor] = useLexicalComposerContext();

  const items = useMemo<ComponentPickerItem[]>(
    () =>
      DATETIME_ITEMS.map(({ value, label, icon, offsetDays, keywords }) => ({
        value,
        label,
        icon,
        keywords,
        onSelect: () => insertDateTime(editor, offsetDays),
      })),
    [editor],
  );

  useComponentPickerItems(items);

  return null;
}
