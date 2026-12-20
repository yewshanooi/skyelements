"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
} from "@/components/ui/item";
import { Copy } from "lucide-react";

const cloneCommand = "git clone https://github.com/yewshanooi/sodium.git";

export default function CopyClient() {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cloneCommand);
      window.clearTimeout(resetTimer.current);
      setCopied(true);
      resetTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setCopied(false);
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <Item variant="outline" className="rounded-xl">
      <ItemContent className="min-w-0">
        <ItemDescription className="line-clamp-none">
          <code className="block bg-muted rounded-sm px-2 py-1 break-all select-all">
            {cloneCommand}
          </code>
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          onClick={handleCopy}
          variant="secondary"
        >
          {!copied && <Copy />}
          {copied ? 'Copied!' : 'Copy'}
        </Button>
      </ItemActions>
    </Item>
  );
}
