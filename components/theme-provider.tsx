'use client';

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme as useNextTheme } from 'next-themes';

type SystemTheme = 'light' | 'dark';

const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)';

function getSystemTheme(): SystemTheme {
  return window.matchMedia(SYSTEM_THEME_QUERY).matches ? 'dark' : 'light';
}

function getServerSystemTheme(): undefined {
  return undefined;
}

function subscribeToSystemTheme(onChange: () => void): () => void {
  const media = window.matchMedia(SYSTEM_THEME_QUERY);
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange();
  };

  // Older Safari versions expose only the legacy MediaQueryList listener API.
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onChange);
  } else {
    media.addListener(onChange);
  }

  // Mobile browsers can miss media-query events while the page is suspended.
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onChange);
  window.addEventListener('focus', onChange);

  return () => {
    if (typeof media.removeEventListener === 'function') {
      media.removeEventListener('change', onChange);
    } else {
      media.removeListener(onChange);
    }
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pageshow', onChange);
    window.removeEventListener('focus', onChange);
  };
}

// Keep consumers' resolved theme in sync with the same fresh device preference
// used to style the page, including after a suspended mobile tab resumes.
export function useTheme() {
  const context = useNextTheme()
  const systemTheme = React.useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemTheme,
    getServerSystemTheme,
  )

  return {
    ...context,
    systemTheme: systemTheme ?? context.systemTheme,
    resolvedTheme: context.theme === "system"
      ? systemTheme ?? context.resolvedTheme
      : context.resolvedTheme,
  }
}

function SystemThemeSync({
  attribute = "data-theme",
  enableSystem = true,
  enableColorScheme = true,
  forcedTheme,
  themes = ["light", "dark"],
  value,
}: React.ComponentProps<typeof NextThemesProvider>) {
  const { theme, resolvedTheme } = useTheme()

  React.useEffect(() => {
    if (!enableSystem || forcedTheme || theme !== "system" || !resolvedTheme) return

    const root = document.documentElement
    const themeValue = value?.[resolvedTheme] ?? resolvedTheme
    const attributes = Array.isArray(attribute) ? attribute : [attribute]
    for (const name of attributes) {
      if (name === "class") {
        root.classList.remove(...themes.map((name) => value?.[name] ?? name))
        root.classList.add(themeValue)
      } else {
        root.setAttribute(name, themeValue)
      }
    }
    if (enableColorScheme) root.style.colorScheme = resolvedTheme
  }, [attribute, enableSystem, enableColorScheme, forcedTheme, theme, resolvedTheme, themes, value])

  return null
}

// Filter out next-themes React 19 false-positive warning for theme FOUC script
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes("Encountered a script tag")) return;
    origError.apply(console, args);
  };
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <SystemThemeSync {...props} />
      {children}
    </NextThemesProvider>
  )
}
