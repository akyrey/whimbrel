import { create } from "zustand";

import { toAppError } from "../../ipc";
import { type SaveOptions, useTabs } from "./tabsStore";
import type { FileRef } from "./model";

type Answer = (confirmed: boolean) => void;

type SecretPromptState = {
  /** Why the save was refused (names the secret, never its value); `null` when not asking. */
  reason: string | null;
  answer: Answer | null;
  ask: (reason: string) => Promise<boolean>;
  reply: (confirmed: boolean) => void;
};

/** The question "save the secret's value anyway?", answered by `SecretSaveDialog`. */
export const useSecretPrompt = create<SecretPromptState>()((set, get) => ({
  reason: null,
  answer: null,
  ask: (reason) =>
    new Promise<boolean>((resolve) => {
      get().answer?.(false);
      set({ reason, answer: resolve });
    }),
  reply: (confirmed) => {
    get().answer?.(confirmed);
    set({ reason: null, answer: null });
  },
}));

/** Saves the tab; when it holds a secret's value, asks before writing it anyway. Resolves to
 * whether it was saved; other errors are thrown. */
export async function saveTab(id: string, target?: FileRef): Promise<boolean> {
  const save = (options?: SaveOptions) => useTabs.getState().save(id, target, options);
  try {
    await save();
    return true;
  } catch (caught) {
    const error = toAppError(caught);
    if (error.code !== "contains_secret") throw caught;
    if (!(await useSecretPrompt.getState().ask(error.message))) return false;
    await save({ allowSecrets: true });
    return true;
  }
}
