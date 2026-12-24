'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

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

/** Distance (px) from the top/bottom edge of the scroll area where auto-scroll kicks in. */
const EDGE = 120;
/** Max scroll speed in px per frame. */
const MAX_SPEED = 24;

/** Nearest ancestor that scrolls vertically, or null when the window scrolls. */
function getScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node && node !== document.body && node !== document.documentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll|overlay)/.test(overflowY) && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * While `active` is true (a drag is in progress), scrolls the nearest scrollable ancestor of
 * `anchorRef` (or the window) when the pointer nears its top/bottom edge. This lets users drag
 * items to targets that are currently out of view.
 */
export function useDragAutoScroll(active: boolean, anchorRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;

    const scroller = getScrollParent(anchorRef.current);
    let pointerY: number | null = null;
    let frame = 0;

    const onDragOver = (e: DragEvent) => {
      pointerY = e.clientY;
    };

    const tick = () => {
      if (pointerY !== null) {
        const bounds = scroller
          ? scroller.getBoundingClientRect()
          : { top: 0, bottom: window.innerHeight };
        let delta = 0;
        if (pointerY < bounds.top + EDGE) {
          delta = -Math.min(1, (bounds.top + EDGE - pointerY) / EDGE);
        } else if (pointerY > bounds.bottom - EDGE) {
          delta = Math.min(1, (pointerY - (bounds.bottom - EDGE)) / EDGE);
        }
        if (delta !== 0) {
          // Always move at least 3px so the scroll never stalls at the edge of the zone.
          const amount = Math.sign(delta) * Math.max(3, Math.round(Math.abs(delta) * MAX_SPEED));
          if (scroller) scroller.scrollTop += amount;
          else window.scrollBy(0, amount);
        }
      }
      frame = requestAnimationFrame(tick);
    };

    document.addEventListener('dragover', onDragOver);
    frame = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener('dragover', onDragOver);
      cancelAnimationFrame(frame);
    };
  }, [active, anchorRef]);
}
