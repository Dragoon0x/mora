import type { Draft } from "immer";
import type { AppState } from "../store";

export type ThemeMode = "dark" | "light";

export interface SettingsState {
  theme: ThemeMode;
}

export interface SettingsActions {
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

export type SettingsSlice = SettingsState & SettingsActions;

type Setter = (recipe: (draft: Draft<AppState>) => void) => void;
type Getter = () => AppState;

export function createSettingsSlice(set: Setter, get: Getter): SettingsSlice {
  return {
    theme: "dark",

    setTheme: (theme) =>
      { set((s) => {
        s.theme = theme;
      }); },

    toggleTheme: () =>
      { set((s) => {
        s.theme = get().theme === "dark" ? "light" : "dark";
      }); },
  };
}
