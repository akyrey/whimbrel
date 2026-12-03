import { create } from "zustand";

import { useCollections } from "../collections/collectionsStore";
import { activeEnvironment } from "../environments/environmentsStore";
import {
  type Example,
  type Request,
  type RequestSendArgs,
  type StoredRequest,
  type StreamEvent,
  exampleApply,
  exampleOverlay,
  requestCancel,
  requestCreate,
  requestRead,
  requestSave,
  requestSend,
  toAppError,
} from "../../ipc";
import { loadJson, saveJson } from "../../lib/storage";
import { useSettings } from "../settings/settingsStore";
import {
  type FileRef,
  type SendStatus,
  type Tab,
  baseDraft,
  changedOnDisk,
  fileTab,
  fileTabId,
  isDirty,
  isUnder,
  leftExample,
  looseTab,
  moved,
  pickedExample,
  relocated,
  resolved,
  savedAs,
  sending,
  scratchTab,
  viewingExample,
  withExample,
} from "./model";

const STORAGE_KEY = "whimbrel.tabs";

/** What survives a restart (FR-2.7): open files with their unsaved edits, and scratch tabs. */
type Stored = {
  files: FileRef[];
  active: string | null;
  drafts?: Record<string, StoredRequest>;
  scratch?: { id: string; draft: StoredRequest }[];
};

/** Edits are remembered this long after the last keystroke. */
const REMEMBER_DELAY_MS = 300;

type TabsState = {
  tabs: Tab[];
  activeId: string | null;
  openFile: (file: FileRef) => Promise<void>;
  newScratch: () => void;
  activate: (id: string) => void;
  close: (id: string) => void;
  edit: (id: string, change: (draft: StoredRequest) => StoredRequest) => void;
  /** Saves to its file; a scratch tab is created in `folder` of `root`. `allowSecrets` writes
   * it even when it holds a secret's value, once the user confirmed that. */
  save: (id: string, target?: FileRef, options?: SaveOptions) => Promise<void>;
  resolve: (id: string, keep: "mine" | "theirs") => void;
  send: (id: string) => Promise<void>;
  /** Opens a request that has no file (cURL import, history) in a new tab. */
  openLoose: (stored: StoredRequest, status?: SendStatus) => void;
  /** Picks the example the editor shows and sending uses (`null`: the request itself). */
  pickExample: (id: string, exampleId: string | null) => Promise<void>;
  /** Adds `example` (the editor's inputs as an overlay on `base`) and picks it. */
  addExample: (id: string, example: Example, base: Request) => void;
  cancel: (id: string) => Promise<void>;
  changedOnDisk: (root: string, paths: string[]) => Promise<void>;
  renamed: (root: string, from: string, to: string, name: string) => void;
  /** A request or folder moved: tabs of it, or of what is inside, follow. */
  relocated: (root: string, from: string, to: string) => void;
  removed: (root: string, path: string) => void;
  restore: () => Promise<void>;
};

export type SaveOptions = { allowSecrets?: boolean };

let scratchCount = 0;

/** What saving writes: the draft, with a picked example's edits folded into that example. */
async function storedOf(tab: Tab): Promise<StoredRequest> {
  const view = tab.example;
  const picked = pickedExample(tab);
  if (!view || !picked) return baseDraft(tab);
  const overlay = await exampleOverlay(view.base, tab.draft.request, picked.id, picked.name);
  const example = { ...overlay, order: picked.order, variables: picked.variables };
  return withExample(tab.draft, view.base, example);
}

/** The collection a tab's variables come from: its own, or the first open one for a scratch
 * request. */
export function rootOf(tab: Tab): string | undefined {
  return tab.file?.root ?? Object.keys(useCollections.getState().views)[0];
}

/** What sending (or previewing) the tab needs. */
export function sendArgs(tab: Tab): RequestSendArgs {
  const root = rootOf(tab);
  const environment = activeEnvironment(root)?.id;
  const picked = pickedExample(tab);
  // The editor already shows a picked example's inputs; only its variables still apply.
  const example =
    picked && tab.example ? { ...picked, query: [], headers: [], body: null } : picked;
  return {
    requestId: tab.id,
    request: tab.draft.request,
    name: tab.draft.name,
    settings: {
      ...tab.draft.settings,
      timeoutMs: tab.draft.settings.timeoutMs ?? useSettings.getState().timeoutMs,
    },
    auth: tab.draft.auth,
    variables: tab.draft.variables,
    captures: tab.draft.captures,
    assertions: tab.draft.assertions,
    ...(tab.file === null ? {} : { path: tab.file.path }),
    ...(root === undefined ? {} : { root }),
    ...(environment === undefined ? {} : { environment }),
    ...(example === null ? {} : { example }),
  };
}

export const useTabs = create<TabsState>()((set, get) => {
  const replace = (id: string, change: (tab: Tab) => Tab) => {
    set({ tabs: get().tabs.map((t) => (t.id === id ? change(t) : t)) });
  };
  let pending: ReturnType<typeof setTimeout> | null = null;
  const remember = () => {
    if (pending !== null) clearTimeout(pending);
    pending = null;
    const tabs = get().tabs;
    const files = tabs.flatMap((t) => (t.file ? [t.file] : []));
    const drafts = Object.fromEntries(
      tabs.filter((t) => t.file && isDirty(t)).map((t) => [t.id, baseDraft(t)]),
    );
    const scratch = tabs.filter((t) => !t.file).map((t) => ({ id: t.id, draft: baseDraft(t) }));
    saveJson(STORAGE_KEY, { files, active: get().activeId, drafts, scratch } satisfies Stored);
  };
  const rememberSoon = () => {
    if (pending !== null) clearTimeout(pending);
    pending = setTimeout(remember, REMEMBER_DELAY_MS);
  };
  const find = (id: string) => get().tabs.find((t) => t.id === id);

  return {
    tabs: [],
    activeId: null,
    openFile: async (file) => {
      const id = fileTabId(file);
      if (!find(id)) {
        const tab = fileTab(file, await requestRead(file.root, file.path));
        // Another open of the same file may have finished while this one read it.
        if (!find(id)) set({ tabs: [...get().tabs, tab] });
      }
      set({ activeId: id });
      remember();
    },
    newScratch: () => {
      scratchCount += 1;
      const tab = scratchTab(`scratch-${String(scratchCount)}`);
      set({ tabs: [...get().tabs, tab], activeId: tab.id });
      remember();
    },
    activate: (id) => {
      set({ activeId: id });
      remember();
    },
    close: (id) => {
      const tabs = get().tabs;
      const index = tabs.findIndex((t) => t.id === id);
      const rest = tabs.filter((t) => t.id !== id);
      const neighbour = rest[Math.min(index, rest.length - 1)]?.id ?? null;
      set({ tabs: rest, activeId: get().activeId === id ? neighbour : get().activeId });
      remember();
    },
    edit: (id, change) => {
      replace(id, (t) => ({ ...t, draft: change(t.draft) }));
      rememberSoon();
    },
    save: async (id, target, options = {}) => {
      const tab = find(id);
      if (!tab) return;
      const stored = await storedOf(tab);
      const allowSecrets = options.allowSecrets === true ? { allowSecrets: true } : {};
      // A file that is gone is written again in its folder.
      const destination =
        tab.file && tab.missing
          ? { root: tab.file.root, path: tab.file.path.split("/").slice(0, -1).join("/") }
          : target;
      if (tab.file && !tab.missing && tab.hash !== null) {
        const hash = await requestSave({ ...tab.file, stored, hash: tab.hash, ...allowSecrets });
        replace(id, (t) => savedAs(t, hash, t.file ?? undefined, stored));
        remember();
        return;
      }
      if (destination) {
        const path = await requestCreate({
          root: destination.root,
          folder: destination.path,
          stored,
          ...allowSecrets,
        });
        const read = await requestRead(destination.root, path);
        const file = { root: destination.root, path };
        set({
          tabs: get().tabs.map((t) =>
            t.id === id
              ? savedAs(t.example ? t : { ...t, draft: read.stored }, read.hash, file, read.stored)
              : t,
          ),
          activeId: get().activeId === id ? fileTabId(file) : get().activeId,
        });
      }
      remember();
    },
    resolve: (id, keep) => {
      replace(id, (t) => resolved(t, keep));
    },
    send: async (id) => {
      const tab = find(id);
      if (!tab || tab.status.kind === "sending") return;
      replace(id, sending);
      const events = () => {
        const status = find(id)?.status;
        return status && status.kind !== "idle" ? status.events : [];
      };
      const onEvent = (event: StreamEvent) => {
        replace(id, (t) =>
          t.status.kind === "sending"
            ? { ...t, status: { kind: "sending", events: [...t.status.events, event] } }
            : t,
        );
      };
      try {
        const { response, checks } = await requestSend(sendArgs(tab), onEvent);
        replace(id, (t) => ({
          ...t,
          status: { kind: "done", response, events: events(), checks },
        }));
      } catch (caught) {
        replace(id, (t) => ({
          ...t,
          status: { kind: "failed", error: toAppError(caught), events: events() },
        }));
      }
    },
    openLoose: (stored, status) => {
      scratchCount += 1;
      const tab = looseTab(`scratch-${String(scratchCount)}`, stored, status);
      set({ tabs: [...get().tabs, tab], activeId: tab.id });
    },
    pickExample: async (id, exampleId) => {
      const tab = find(id);
      const example = tab?.draft.examples.find((e) => e.id === exampleId);
      replace(id, leftExample);
      const left = find(id);
      if (!left || !example) return;
      const base = left.draft.request;
      const applied = await exampleApply(base, example);
      replace(id, (t) => viewingExample(leftExample(t), example.id, base, applied));
    },
    addExample: (id, example, base) => {
      replace(id, (t) => {
        const draft = { ...t.draft, examples: [...t.draft.examples, example] };
        return { ...t, draft, example: { id: example.id, base, applied: draft.request } };
      });
    },
    cancel: async (id) => {
      if (find(id)?.status.kind !== "sending") return;
      // The pending send rejects with `cancelled`, which ends the sending state.
      await requestCancel(id).catch(() => false);
    },
    changedOnDisk: async (root, paths) => {
      const affected = get().tabs.filter(
        (t) => t.file?.root === root && paths.includes(t.file.path),
      );
      for (const tab of affected) {
        const file = tab.file;
        if (!file) continue;
        try {
          const read = await requestRead(file.root, file.path);
          replace(tab.id, (t) => changedOnDisk(t, read));
        } catch {
          replace(tab.id, (t) => ({ ...t, missing: true }));
        }
      }
    },
    renamed: (root, from, to, name) => {
      set({
        tabs: get().tabs.map((t) =>
          t.file?.root === root && t.file.path === from ? moved(t, { root, path: to }, name) : t,
        ),
        activeId:
          get().activeId === fileTabId({ root, path: from })
            ? fileTabId({ root, path: to })
            : get().activeId,
      });
      remember();
    },
    relocated: (root, from, to) => {
      const before = get().tabs;
      const tabs = before.map((t) => relocated(t, root, from, to));
      const index = before.findIndex((t) => t.id === get().activeId);
      set({ tabs, activeId: index === -1 ? get().activeId : (tabs[index]?.id ?? null) });
      remember();
    },
    removed: (root, path) => {
      const gone = get().tabs.filter((t) => isUnder(t, root, path));
      gone.forEach((t) => {
        get().close(t.id);
      });
    },
    restore: async () => {
      const stored = loadJson<Stored>(STORAGE_KEY, { files: [], active: null });
      for (const file of stored.files) {
        // A file that is gone is simply not reopened.
        await get()
          .openFile(file)
          .catch(() => undefined);
      }
      const drafts = stored.drafts ?? {};
      const scratch = (stored.scratch ?? []).map((s) => ({ ...scratchTab(s.id), draft: s.draft }));
      scratchCount = Math.max(
        scratchCount,
        ...scratch.map((s) => Number.parseInt(s.id.replace(/\D/g, ""), 10) || 0),
      );
      set({
        tabs: [
          ...get().tabs.map((t) => {
            const draft = drafts[t.id];
            return draft ? { ...t, draft } : t;
          }),
          ...scratch,
        ],
      });
      const active = stored.active;
      if (active && find(active)) set({ activeId: active });
    },
  };
});

/** The active tab, or `undefined`. */
export function useActiveTab(): Tab | undefined {
  return useTabs((s) => s.tabs.find((t) => t.id === s.activeId));
}
