import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform, StyleSheet } from 'react-native';
import { getStoredItem, saveStoredItem } from '@/lib/storage';
import {
  AppTheme,
  ThemeColors,
  ThemeMode,
  themes,
} from '@/theme/tokens';

export const THEME_STORAGE_KEY = '@finanzapp_theme_mode_v1';

export interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  theme: AppTheme;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const defaultTheme = themes.dark;

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  isDark: true,
  theme: defaultTheme,
  colors: defaultTheme.colors,
  setMode: () => {},
  toggleTheme: () => {},
});

function readInitialWebTheme(): ThemeMode {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Ignorar errores de acceso a localStorage
    }
  }
  return 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialWebTheme);

  useEffect(() => {
    let mounted = true;
    getStoredItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'light' || stored === 'dark') {
          setModeState(stored);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const theme = useMemo(() => themes[mode], [mode]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const styleId = 'finanzapp-theme-global-web';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      *, *::before, *::after {
        box-sizing: border-box;
        -webkit-tap-highlight-color: transparent;
      }
      html, body, #root {
        width: 100%;
        max-width: 100%;
        background-color: ${theme.colors.canvas};
        color: ${theme.colors.textPrimary};
        color-scheme: ${theme.mode};
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        -webkit-text-size-adjust: 100%;
        text-size-adjust: 100%;
        overscroll-behavior: none;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      input:focus, input:focus-visible,
      textarea:focus, textarea:focus-visible,
      select:focus, select:focus-visible {
        outline: none !important;
        box-shadow: none;
      }
    `;

    // Sync iOS/Android PWA status bar & overscroll background with active theme
    document.documentElement.style.backgroundColor = theme.colors.canvas;
    document.documentElement.style.colorScheme = theme.mode;
    if (document.body) {
      document.body.style.backgroundColor = theme.colors.canvas;
    }

    const existingMetas = Array.from(
      document.querySelectorAll('meta[name="theme-color"]')
    );
    if (existingMetas.length === 0) {
      const themeMeta = document.createElement('meta');
      themeMeta.setAttribute('name', 'theme-color');
      themeMeta.setAttribute('content', theme.colors.canvas);
      document.head.appendChild(themeMeta);
    } else {
      existingMetas.forEach((meta, index) => {
        if (index === 0) {
          meta.removeAttribute('media');
          meta.setAttribute('content', theme.colors.canvas);
        } else {
          meta.remove();
        }
      });
    }
  }, [theme]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    saveStoredItem(THEME_STORAGE_KEY, nextMode).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveStoredItem(THEME_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      theme,
      colors: theme.colors,
      setMode,
      toggleTheme,
    }),
    [mode, theme, setMode, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (theme: AppTheme) => T
): T {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [theme, factory]);
}
