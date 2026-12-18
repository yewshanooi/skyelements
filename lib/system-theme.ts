export type SystemTheme = 'light' | 'dark';

const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)';

export function getSystemTheme(): SystemTheme {
  return window.matchMedia(SYSTEM_THEME_QUERY).matches ? 'dark' : 'light';
}

export function getServerSystemTheme(): undefined {
  return undefined;
}

export function subscribeToSystemTheme(onChange: () => void): () => void {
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
