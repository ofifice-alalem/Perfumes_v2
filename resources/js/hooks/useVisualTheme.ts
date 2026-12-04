import { useCallback, useEffect, useState } from 'react';

export type VisualTheme = 'legacy' | 'modern';
export type ColorMode = 'light' | 'dark';

const VISUAL_THEME_STORAGE_KEY = 'visual_theme';
const DEFAULT_VISUAL_THEME: VisualTheme = 'modern';

function isValidVisualTheme(value: string | null): value is VisualTheme {
  return value === 'legacy' || value === 'modern';
}

export function resolveInitialVisualTheme(): VisualTheme {
  if (typeof window === 'undefined') return DEFAULT_VISUAL_THEME;

  const params = new URLSearchParams(window.location.search);
  const queryTheme = params.get('visual_theme');
  if (isValidVisualTheme(queryTheme)) {
    window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, queryTheme);
    return queryTheme;
  }

  const stored = window.localStorage.getItem(VISUAL_THEME_STORAGE_KEY);
  if (isValidVisualTheme(stored)) {
    return stored;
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
 * the light/dark color mode, applying data-* attributes on <html>.
 */
export function useVisualTheme(colorMode: ColorMode) {
  const [visualTheme, setVisualThemeState] = useState<VisualTheme>(resolveInitialVisualTheme);

  useEffect(() => {
    applyVisualThemeAttributes(visualTheme, colorMode);
  }, [visualTheme, colorMode]);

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
