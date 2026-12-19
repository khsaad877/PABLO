'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  CLASSIC_THEME_STORAGE_KEY,
  DEFAULT_CLASSIC_THEME_ID,
  DEFAULT_GIRLS_THEME_ID,
  GIRLS_THEME_STORAGE_KEY,
  MODE_STORAGE_KEY,
  getThemeDefinition,
  isValidClassicTheme,
  isValidGirlsTheme,
  type ClassicThemeId,
  type GirlsThemeId,
  type ThemeId,
} from '@/lib/themes';
import type { GameMode } from '@/types/game';

interface ThemeContextValue {
  /** User's chosen Home/default mode persisted in localStorage */
  preferredMode: GameMode;
  /** Effective mode (room override if inside a room, otherwise preferredMode) */
  activeMode: GameMode;
  /** Active theme for the current activeMode */
  theme: ThemeId;
  setPreferredMode: (mode: GameMode) => void;
  setRoomModeOverride: (mode: GameMode | null) => void;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  preferredMode: 'classic',
  activeMode: 'classic',
  theme: DEFAULT_CLASSIC_THEME_ID,
  setPreferredMode: () => undefined,
  setRoomModeOverride: () => undefined,
  setTheme: () => undefined,
});

function applyThemeToDom(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const def = getThemeDefinition(themeId);
  document.documentElement.dataset.theme = themeId;
  if (def.isLight) {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', def.themeColor);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preferredMode, setPreferredModeState] = useState<GameMode>('classic');
  const [roomModeOverride, setRoomModeOverrideState] = useState<GameMode | null>(null);
  const [classicTheme, setClassicTheme] = useState<ClassicThemeId>(DEFAULT_CLASSIC_THEME_ID);
  const [girlsTheme, setGirlsTheme] = useState<GirlsThemeId>(DEFAULT_GIRLS_THEME_ID);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate saved mode & per-mode themes from localStorage
  useEffect(() => {
    try {
      const storedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (storedMode === 'girls' || storedMode === 'classic') {
        setPreferredModeState(storedMode);
      }
      const storedClassic = window.localStorage.getItem(CLASSIC_THEME_STORAGE_KEY);
      if (isValidClassicTheme(storedClassic)) {
        setClassicTheme(storedClassic);
      }
      const storedGirls = window.localStorage.getItem(GIRLS_THEME_STORAGE_KEY);
      if (isValidGirlsTheme(storedGirls)) {
        setGirlsTheme(storedGirls);
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const activeMode: GameMode = roomModeOverride ?? preferredMode;
  const theme: ThemeId = activeMode === 'girls' ? girlsTheme : classicTheme;

  useEffect(() => {
    if (!hydrated) return;
    applyThemeToDom(theme);
  }, [hydrated, theme]);

  const setPreferredMode = useCallback((mode: GameMode) => {
    setPreferredModeState(mode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
  }, []);

  const setRoomModeOverride = useCallback((mode: GameMode | null) => {
    setRoomModeOverrideState(mode);
  }, []);

  const setTheme = useCallback((next: ThemeId) => {
    if (isValidGirlsTheme(next)) {
      setGirlsTheme(next);
      try {
        window.localStorage.setItem(GIRLS_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
    } else if (isValidClassicTheme(next)) {
      setClassicTheme(next);
      try {
        window.localStorage.setItem(CLASSIC_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        preferredMode,
        activeMode,
        theme,
        setPreferredMode,
        setRoomModeOverride,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
