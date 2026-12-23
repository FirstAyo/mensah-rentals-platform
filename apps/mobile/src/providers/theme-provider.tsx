import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform, useColorScheme } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'mensah-rentals.theme.v1';

const palettes = {
  light: {
    background: '#f8f6f3',
    border: '#ded7ce',
    card: '#ffffff',
    muted: '#667085',
    primary: '#a95700',
    primaryContrast: '#ffffff',
    text: '#121826',
  },
  dark: {
    background: '#111318',
    border: '#343943',
    card: '#1b1e25',
    muted: '#a6adbb',
    primary: '#e49748',
    primaryContrast: '#1b1208',
    text: '#f5f6f8',
  },
} as const;

async function readPreference(): Promise<ThemePreference | null> {
  const value =
    Platform.OS === 'web'
      ? globalThis.localStorage?.getItem(STORAGE_KEY)
      : await SecureStore.getItemAsync(STORAGE_KEY);
  return value === 'system' || value === 'light' || value === 'dark'
    ? value
    : null;
}

async function writePreference(value: ThemePreference) {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(STORAGE_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(STORAGE_KEY, value);
}

interface ThemeContextValue {
  colors: (typeof palettes)[ResolvedTheme];
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (value: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function MobileThemeProvider({ children }: { children: ReactNode }) {
  const systemTheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    void readPreference().then((stored) => {
      if (stored) setPreferenceState(stored);
    });
  }, []);

  const setPreference = (value: ThemePreference) => {
    setPreferenceState(value);
    void writePreference(value);
  };
  const resolvedTheme = preference === 'system' ? systemTheme : preference;
  const value = useMemo(
    () => ({
      colors: palettes[resolvedTheme],
      preference,
      resolvedTheme,
      setPreference,
    }),
    [preference, resolvedTheme],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useMobileTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('MobileThemeProvider is missing.');
  return value;
}
