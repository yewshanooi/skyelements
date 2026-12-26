import { useEffect, useState, useSyncExternalStore } from "react";

import { COMMAND_PRIORITY_LOW } from "lexical";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

import { cn } from "cn";

import {
  SPEECH_TO_TEXT_COMMAND,
  SUPPORT_SPEECH_RECOGNITION,
} from "@/components/editor/extensions/speech-to-text";
import { useTranslation } from "@/components/editor/plugins/i18n-plugin";
import { Mic as LucideMic, MicOff as LucideMicOff } from "lucide-react";
import { Button } from "@/components/editor/ui/button";

function SpeechToTextButton() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    return editor.registerCommand(
      SPEECH_TO_TEXT_COMMAND,
      (enabled) => {
        setIsListening(enabled);
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor]);

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className={cn(
        "text-muted-foreground",
        isListening && "text-destructive hover:text-destructive",
      )}
      title={t.speechToText}
      aria-label={t.speechToText}
      aria-pressed={isListening}
      onClick={() =>
        editor.dispatchCommand(SPEECH_TO_TEXT_COMMAND, !isListening)
      }
    >
      <LucideMic />
    </Button>
  );
}

// Speech recognition support is fixed for the lifetime of the page.
const subscribe = () => () => {};

export function SpeechToTextPlugin() {
  const { t } = useTranslation();
  const supported = useSyncExternalStore(
    subscribe,
    () => SUPPORT_SPEECH_RECOGNITION,
    () => false,
  );

  if (supported) {
    return <SpeechToTextButton />;
  }

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className="text-muted-foreground"
      title={t.speechToText}
      aria-label={t.speechToText}
      disabled
    >
      <LucideMicOff />
    </Button>
  );
}
