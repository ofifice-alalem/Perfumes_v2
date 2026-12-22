import { useCallback, useEffect, useState } from 'react';

export type VisualTheme = 'legacy' | 'modern';
export type ColorMode = 'light' | 'dark';

const VISUAL_THEME_STORAGE_KEY = 'visual_theme';
const DEFAULT_VISUAL_THEME: VisualTheme = 'modern';

export function isValidVisualTheme(value: unknown): value is VisualTheme {
  return value === 'legacy' || value === 'modern';
}

export function resolveInitialVisualTheme(serverTheme?: unknown): VisualTheme {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const queryTheme = params.get('visual_theme');
    if (isValidVisualTheme(queryTheme)) {
      window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, queryTheme);
      return queryTheme;
    }
  }

  if (isValidVisualTheme(serverTheme)) {
    return serverTheme;
  }

  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(VISUAL_THEME_STORAGE_KEY);
    if (isValidVisualTheme(stored)) {
      return stored;
    }
  }

  return DEFAULT_VISUAL_THEME;
}

export function applyVisualThemeAttributes(
  visualTheme: VisualTheme,
  colorMode: ColorMode
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-visual-theme', visualTheme);
  root.setAttribute('data-color-mode', colorMode);
}

export function isThemeSwitcherFeatureEnabled(): boolean {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  if (metaEnv?.VITE_ENABLE_THEME_SWITCHER === 'true') {
    return true;
  }
  if (typeof window !== 'undefined') {
    return window.localStorage.getItem('enable_theme_switcher') === 'true';
  }
  return false;
}

/**
 * Manages the visual theme layer ('legacy' | 'modern') separately from
 * the light/dark color mode, syncing with server settings and applying data-* attributes on <html>.
 */
export function useVisualTheme(colorMode: ColorMode, serverTheme?: unknown) {
  const [visualTheme, setVisualThemeState] = useState<VisualTheme>(() =>
    resolveInitialVisualTheme(serverTheme)
  );

  // Keep local state & storage aligned with the database-persisted theme unless overridden by URL query
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const queryTheme = new URLSearchParams(window.location.search).get('visual_theme');
      if (isValidVisualTheme(queryTheme)) return;
    }
    if (isValidVisualTheme(serverTheme)) {
      setVisualThemeState(serverTheme);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, serverTheme);
      }
    }
  }, [serverTheme]);

  useEffect(() => {
    applyVisualThemeAttributes(visualTheme, colorMode);
  }, [visualTheme, colorMode]);

  // Sync visual theme instantly across open tabs (e.g. changing theme in Settings tab)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === VISUAL_THEME_STORAGE_KEY && isValidVisualTheme(e.newValue)) {
        setVisualThemeState(e.newValue);
        applyVisualThemeAttributes(e.newValue, colorMode);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [colorMode]);

  const setVisualTheme = useCallback(
    (next: VisualTheme) => {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, next);
      }
      setVisualThemeState(next);
      applyVisualThemeAttributes(next, colorMode);
    },
    [colorMode]
  );

  const toggleVisualTheme = useCallback(() => {
    setVisualTheme(visualTheme === 'modern' ? 'legacy' : 'modern');
  }, [visualTheme, setVisualTheme]);

  return {
    visualTheme,
    setVisualTheme,
    toggleVisualTheme,
    isThemeSwitcherEnabled: isThemeSwitcherFeatureEnabled(),
  };
}
