"use client";
import { useSyncExternalStore } from 'react';
import { useTheme as useNextTheme } from '@/components/theme-provider';

export type Theme = 'light' | 'dark' | 'system';

const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function useTheme() {
  const { theme, setTheme, resolvedTheme } = useNextTheme();
  const mounted = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);

  const isDarkMode = mounted ? resolvedTheme === 'dark' : false;

  return {
    theme: (theme as Theme) || 'system',
    isDarkMode,
    mounted,
    setTheme: (t: Theme) => setTheme(t),
  };
}

