import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface PopoverPosition {
  top?: number;
  bottom?: number;
  left: number;
  maxHeight: number;
}

export function getPopoverPosition(
  anchor: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>,
  width: number, height: number, viewportWidth: number, viewportHeight: number,
): PopoverPosition {
  const margin = 12;
  const gap = 4;
  const below = viewportHeight - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;
  const openAbove = below < height && above > below;
  const maxLeft = viewportWidth - width - margin;
  const left = Math.max(margin, Math.min(maxLeft, anchor.left > maxLeft ? anchor.right - width : anchor.left));
  const maxHeight = Math.max(0, Math.min(viewportHeight - 2 * margin, openAbove ? above : below));
  return openAbove
    ? { bottom: Math.max(margin, viewportHeight - anchor.top + gap), left, maxHeight }
    : { top: Math.max(margin, anchor.bottom + gap), left, maxHeight };
}

export function useTablePopover(kind: 'date' | 'option' | 'location', onClose: () => void) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  const computePosition = useCallback(() => {
    const anchor = anchorRef.current?.parentElement || anchorRef.current;
    if (!anchor) return;
    const parentRect = anchor.getBoundingClientRect();
    if (parentRect.width === 0 && parentRect.height === 0) return;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const compact = kind === 'option';
    const preferredWidth = compact ? 256 : kind === 'location' && viewportWidth < 640 ? 270 : 285;
    const preferredHeight = compact ? 280 : kind === 'location' ? 320 : 340;
    const popoverWidth = popoverRef.current?.offsetWidth || preferredWidth;
    const panel = popoverRef.current;
    const popoverHeight = panel ? Math.max(panel.offsetHeight, panel.scrollHeight) : preferredHeight;
    const next = getPopoverPosition(parentRect, popoverWidth, popoverHeight, viewportWidth, viewportHeight);

    // Scroll events fire constantly; skip the re-render when nothing moved.
    setPosition((prev) =>
      prev &&
      prev.maxHeight === next.maxHeight &&
      prev.left === next.left &&
      prev.top === next.top &&
      prev.bottom === next.bottom
        ? prev
        : next
    );
  }, [kind]);

  const mounted = position !== null;
  useLayoutEffect(() => {
    computePosition();
    const panel = popoverRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(computePosition);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [computePosition, mounted]);

  useEffect(() => {
    window.addEventListener('resize', computePosition);
    window.addEventListener('scroll', computePosition, true);
    return () => {
      window.removeEventListener('resize', computePosition);
      window.removeEventListener('scroll', computePosition, true);
    };
  }, [computePosition]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (anchorRef.current?.parentElement?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };

    document.addEventListener('pointerdown', handleClickOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const style = position && {
    ...position,
    position: 'fixed' as const,
    zIndex: 99999,
    overflowY: 'auto' as const,
  };
  return { anchorRef, popoverRef, style };
}
