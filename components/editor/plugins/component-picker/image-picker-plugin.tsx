import { useMemo } from "react";

import { useImageFilePicker } from "@/components/editor/plugins/block-insert/insert-image-plugin";
import {
  type ComponentPickerItem,
  useComponentPickerItems,
} from "@/components/editor/plugins/component-picker/component-picker-plugin";
import { Image as LucideImage } from "lucide-react";

export function ImagePickerPlugin() {
  const { pick, input } = useImageFilePicker();

  const items = useMemo<ComponentPickerItem[]>(
    () => [
      {
        value: "image",
        label: "Image",
        icon: <LucideImage className="text-muted-foreground" />,
        keywords: ["image", "photo", "picture", "file", "img"],
        onSelect: pick,
      },
    ],
    [pick],
  );

  useComponentPickerItems(items);

  return input;
}
