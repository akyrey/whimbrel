import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { methodClass } from "../collections/methodClass";
import { type Tab, isDirty } from "./model";

type Props = {
  tabs: readonly Tab[];
  activeId: string | null;
  onPick: (id: string) => void;
  onClose: (id: string) => void;
  onDismiss: () => void;
};

/** Where a tab's request lives, to tell apart tabs with the same name. */
const placeOf = (tab: Tab): string => tab.file?.path ?? "Not saved";

function matches(tab: Tab, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return [tab.draft.name, tab.draft.request.url, placeOf(tab)].some((text) =>
    text.toLowerCase().includes(needle),
  );
}

/** Every open tab in a list to search, switch to or close: the strip may not show them all. */
export function OpenTabsList({ tabs, activeId, onPick, onClose, onDismiss }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const shown = tabs.filter((t) => matches(t, query));

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("mousedown", onPointer);
    };
  }, [onDismiss]);

  const onKeyDown = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    const move = moves[e.key];
    if (move !== undefined) {
      e.preventDefault();
      setCursor((c) => Math.min(Math.max(c + move, 0), Math.max(shown.length - 1, 0)));
    } else if (e.key === "Enter") {
      const target = shown[cursor];
      if (target) onPick(target.id);
    } else if (e.key === "Escape") {
      onDismiss();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Open tabs"
      className="absolute top-full right-0 z-40 mt-1 flex w-96 max-w-[90vw] flex-col rounded border border-zinc-700 bg-zinc-900 shadow-lg"
      onKeyDown={onKeyDown}
    >
      <input
        type="search"
        aria-label="Find a tab"
        placeholder="Find a tab…"
        // The list opens to search it.
        autoFocus
        className="input m-2"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
        }}
      />
      <ul role="listbox" aria-label="Tabs" className="max-h-[60vh] overflow-y-auto pb-1">
        {shown.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">No tab matches</li>}
        {shown.map((tab, index) => (
          <li
            key={tab.id}
            role="option"
            aria-selected={tab.id === activeId}
            className={`flex items-center gap-2 px-3 py-1 text-sm ${index === cursor ? "bg-zinc-800" : ""}`}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
              onClick={() => {
                onPick(tab.id);
              }}
            >
              <span
                className={`w-12 shrink-0 font-mono text-[10px] ${methodClass(tab.draft.request.method)}`}
              >
                {tab.draft.request.method}
              </span>
              <span
                className={`truncate ${tab.id === activeId ? "text-zinc-100" : "text-zinc-300"}`}
              >
                {tab.draft.name}
                {isDirty(tab) && <span className="ml-1 text-amber-300">•</span>}
              </span>
              <span className="ml-auto truncate text-xs text-zinc-500">{placeOf(tab)}</span>
            </button>
            <button
              type="button"
              aria-label={`Close ${tab.draft.name}`}
              className="text-zinc-500 hover:text-zinc-200"
              onClick={() => {
                onClose(tab.id);
              }}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
