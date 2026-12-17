/** The user's settings (FR-9.1), kept in localStorage and checked when read back. */
import type { EditorKeymap } from "@roost/editor";
import type { ThemeSetting } from "@roost/ui";
import { create } from "zustand";

import { loadJson, saveJson } from "../../lib/storage";

const STORAGE_KEY = "whimbrel.settings";
export const FONT_SIZES = [11, 12, 13, 14, 15, 16, 18, 20] as const;
const THEMES: readonly ThemeSetting[] = ["system", "dark", "light"];
export const EDITOR_KEYMAPS: readonly EditorKeymap[] = ["standard", "vim"];

export type Settings = {
  theme: ThemeSetting;
  /** Editor font size in pixels. */
  fontSize: number;
  /** For requests without their own timeout; `null`: the engine's (30 s). */
  timeoutMs: number | null;
  /** Look for an update when the app starts (FR-9.2). */
  checkUpdatesOnBoot: boolean;
  /** The body editor's keys: CodeMirror's standard ones or Vim's (Dunlin 11.12, D-H31). */
  editorKeymap: EditorKeymap;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  fontSize: 13,
  timeoutMs: null,
  checkUpdatesOnBoot: true,
  editorKeymap: "standard",
};

const oneOf = <T>(allowed: readonly T[], value: unknown, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const isTimeout = (value: unknown): value is number | null =>
  value === null || (Number.isSafeInteger(value) && (value as number) > 0);

/** Settings from storage: each value that is missing or not understood takes its default, so
 * one bad value (an older or edited file) does not lose the others. */
export function readSettings(stored: unknown): Settings {
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) {
    return DEFAULT_SETTINGS;
  }
  const raw = stored as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    theme: oneOf(THEMES, raw.theme, d.theme),
    fontSize: oneOf<number>(FONT_SIZES, raw.fontSize, d.fontSize),
    timeoutMs: isTimeout(raw.timeoutMs) ? raw.timeoutMs : d.timeoutMs,
    checkUpdatesOnBoot:
      typeof raw.checkUpdatesOnBoot === "boolean" ? raw.checkUpdatesOnBoot : d.checkUpdatesOnBoot,
    editorKeymap: oneOf(EDITOR_KEYMAPS, raw.editorKeymap, d.editorKeymap),
  };
}

type SettingsState = Settings & { change: (patch: Partial<Settings>) => void };

export const useSettings = create<SettingsState>()((set, get) => ({
  ...readSettings(loadJson<unknown>(STORAGE_KEY, {})),
  change: (patch) => {
    set(patch);
    const { theme, fontSize, timeoutMs, checkUpdatesOnBoot, editorKeymap } = get();
    saveJson(STORAGE_KEY, {
      theme,
      fontSize,
      timeoutMs,
      checkUpdatesOnBoot,
      editorKeymap,
    } satisfies Settings);
  },
}));
