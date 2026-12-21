import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function sortByPinned<T extends { is_pinned: boolean; updated_at: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

export function setItemPinned<T extends { id: string; is_pinned: boolean; updated_at: string }>(
  items: readonly T[], id: string, pinned: boolean
): T[] {
  return sortByPinned(items.map(item => item.id === id ? { ...item, is_pinned: pinned } : item));
}
