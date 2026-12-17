import { DEFAULT_SETTINGS, readSettings } from "./settingsStore";

describe("stored settings", () => {
  it("keeps every valid value, Vim keys included", () => {
    const stored = {
      theme: "dark",
      fontSize: 16,
      timeoutMs: 5000,
      checkUpdatesOnBoot: false,
      editorKeymap: "vim",
    };

    expect(readSettings(stored)).toEqual(stored);
  });

  it("uses the standard keys unless Vim was chosen", () => {
    expect(readSettings({}).editorKeymap).toBe("standard");
    expect(readSettings({ editorKeymap: "emacs" }).editorKeymap).toBe("standard");
    expect(readSettings({ editorKeymap: 1 }).editorKeymap).toBe("standard");
  });

  it("drops values it does not understand, keeping the rest", () => {
    const stored = {
      theme: "sepia",
      fontSize: 99,
      timeoutMs: -5,
      checkUpdatesOnBoot: "yes",
      editorKeymap: "vim",
    };

    expect(readSettings(stored)).toEqual({ ...DEFAULT_SETTINGS, editorKeymap: "vim" });
  });

  it("falls back to the defaults for anything that is not an object", () => {
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings("vim")).toEqual(DEFAULT_SETTINGS);
    expect(readSettings([1, 2])).toEqual(DEFAULT_SETTINGS);
  });
});
