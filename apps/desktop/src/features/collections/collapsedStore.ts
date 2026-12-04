/** Which open collections are collapsed in the sidebar, remembered across starts. */
import { create } from "zustand";

import { loadJson, saveJson } from "../../lib/storage";

const STORAGE_KEY = "whimbrel.collapsedCollections";

type CollapsedState = {
  /** Roots of the collapsed collections. */
  collapsed: readonly string[];
  toggle: (root: string) => void;
};

export const useCollapsed = create<CollapsedState>()((set, get) => ({
  collapsed: loadJson<string[]>(STORAGE_KEY, []),
  toggle: (root) => {
    const current = get().collapsed;
    const collapsed = current.includes(root)
      ? current.filter((r) => r !== root)
      : [...current, root];
    set({ collapsed });
    saveJson(STORAGE_KEY, collapsed);
  },
}));
