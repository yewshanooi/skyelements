import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface PopoverPosition {
  top?: number;
  bottom?: number;
  left: number;
  placement: 'bottom' | 'top';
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
    const popoverHeight = popoverRef.current?.offsetHeight || preferredHeight;

    const spaceBelow = viewportHeight - parentRect.bottom;
    const spaceAbove = parentRect.top;

    let placement: 'bottom' | 'top' = 'bottom';
    if (spaceBelow < Math.min(popoverHeight, compact ? 260 : 330) && (spaceAbove > spaceBelow || spaceAbove > (compact ? 180 : 200))) {
      placement = 'top';
    }

    let left = parentRect.left;
    if (left + popoverWidth > viewportWidth - 12) {
      left = parentRect.right - popoverWidth;
    }
    left = Math.max(12, Math.min(left, viewportWidth - popoverWidth - 12));

    const next: PopoverPosition =
      placement === 'top'
        ? { bottom: viewportHeight - parentRect.top + 4, left, placement }
        : { top: parentRect.bottom + 4, left, placement };

    // Scroll events fire constantly; skip the re-render when nothing moved.
    setPosition((prev) =>
      prev &&
      prev.placement === next.placement &&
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
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return { anchorRef, popoverRef, position };
}
