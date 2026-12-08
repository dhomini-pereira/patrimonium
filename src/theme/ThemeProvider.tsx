import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

type ThemePreference = "automatic" | "light" | "dark";

interface ThemeContextValue {
  preference: ThemePreference;
  dark: boolean;
  setPreference(preference: ThemePreference): Promise<void>;
  toggleTheme(): Promise<void>;
}

const THEME_KEY = "patrimonium-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: React.PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] =
    useState<ThemePreference>("automatic");
  const preferenceChanged = useRef(false);
  const dark =
    preference === "dark" ||
    (preference === "automatic" && systemScheme === "dark");

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (
          active &&
          !preferenceChanged.current &&
          (saved === "automatic" || saved === "light" || saved === "dark")
        ) {
          setPreferenceState(saved);
        }
      })
      .catch((error: unknown) => {
        console.warn("Não foi possível carregar a preferência de tema.", error);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    const previous = preference;
    preferenceChanged.current = true;
    setPreferenceState(next);
    try {
      await AsyncStorage.setItem(THEME_KEY, next);
    } catch (error) {
      setPreferenceState(previous);
      throw error;
    }
  }, [preference]);

  const toggleTheme = useCallback(
    () => setPreference(dark ? "light" : "dark"),
    [dark, setPreference],
  );

  const value = useMemo(
    () => ({ preference, dark, setPreference, toggleTheme }),
    [preference, dark, setPreference, toggleTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme precisa estar dentro de ThemeProvider.");
  return value;
}
