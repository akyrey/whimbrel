import { create } from "zustand";

type OpenTabsListState = {
  /** Whether the list of every open tab is showing under the tab strip. */
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
};

/** The open tabs list opens from the count button, ⌘E and the palette, so its state is shared. */
export const useOpenTabsList = create<OpenTabsListState>()((set) => ({
  open: false,
  setOpen: (open) => {
    set({ open });
  },
  toggle: () => {
    set((s) => ({ open: !s.open }));
  },
}));
