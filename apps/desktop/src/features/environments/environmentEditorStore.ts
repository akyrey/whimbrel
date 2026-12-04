/** Which collection's environment editor is open, so the sidebar and a variable's hover card
 * open the same one. */
import { create } from "zustand";

/** `selected`: the environment to show, `null` for the collection's own variables, absent for
 * the one in use. */
export type EditorTarget = { root: string; selected?: string | null };

type EnvironmentEditorState = {
  target: EditorTarget | null;
  open: (target: EditorTarget) => void;
  close: () => void;
};

export const useEnvironmentEditor = create<EnvironmentEditorState>()((set) => ({
  target: null,
  open: (target) => {
    set({ target });
  },
  close: () => {
    set({ target: null });
  },
}));
