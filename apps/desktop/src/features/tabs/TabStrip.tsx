import { ConfirmDialog, OpenTabsList } from "@roost/ui";
import { type MouseEvent, type WheelEvent, useCallback, useEffect, useRef, useState } from "react";

import { methodClass } from "../collections/methodClass";
import { useSpecs } from "../openapi/specsStore";
import { type Tab, isDirty } from "./model";
import { openTabRows } from "./openTabRows";
import { useOpenTabsList } from "./openTabsListStore";
import { useTabs } from "./tabsStore";

const MIDDLE_BUTTON = 1;

/** A tab click also leaves the spec browser, even for the tab already active. */
function show(id: string): void {
  useSpecs.getState().close();
  useTabs.getState().activate(id);
}

type ItemProps = { tab: Tab; active: boolean; onClose: (id: string) => void };

function TabItem({ tab, active, onClose }: ItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  const { method } = tab.draft.request;
  return (
    <div
      ref={ref}
      title={tab.file?.path ?? tab.draft.name}
      className={`flex max-w-56 min-w-28 shrink items-center border-r border-zinc-800 text-sm ${active ? "bg-zinc-950 text-zinc-100 shadow-[inset_0_2px_0_var(--color-sky-500)]" : "text-zinc-400"}`}
      onMouseDown={(e: MouseEvent) => {
        // Keeps the middle button from starting autoscroll.
        if (e.button === MIDDLE_BUTTON) e.preventDefault();
      }}
      onAuxClick={(e: MouseEvent) => {
        if (e.button === MIDDLE_BUTTON) onClose(tab.id);
      }}
    >
      <button
        type="button"
        role="tab"
        aria-selected={active}
        className="flex min-w-0 flex-1 items-baseline gap-1.5 py-1.5 pl-3"
        onClick={() => {
          show(tab.id);
        }}
      >
        <span className={`shrink-0 font-mono text-[10px] ${methodClass(method)}`}>{method}</span>
        <span className="truncate">{tab.draft.name}</span>
        {isDirty(tab) && (
          <span className="text-amber-300" aria-label="unsaved">
            •
          </span>
        )}
      </button>
      <button
        type="button"
        aria-label={`Close ${tab.draft.name}`}
        className="px-2 text-zinc-500 hover:text-zinc-200"
        onClick={() => {
          onClose(tab.id);
        }}
      >
        ✕
      </button>
    </div>
  );
}

/** Open requests, each with its method; a dot marks unsaved edits; closing an unsaved tab
 * (✕ or the middle button) asks first. Tabs shrink before the strip scrolls, the wheel
 * scrolls it, and a list of every tab finds the ones out of sight. */
export function TabStrip() {
  const tabs = useTabs((s) => s.tabs);
  const activeId = useTabs((s) => s.activeId);
  const [closing, setClosing] = useState<string | null>(null);
  const listing = useOpenTabsList((s) => s.open);
  const setListing = useOpenTabsList((s) => s.setOpen);
  const { close, newScratch } = useTabs.getState();
  const askClose = (id: string) => {
    const tab = tabs.find((t) => t.id === id);
    if (tab && isDirty(tab)) setClosing(id);
    else close(id);
  };
  const dismissList = useCallback(() => {
    setListing(false);
  }, [setListing]);
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    // A mouse wheel scrolls vertically; across is the only way this strip goes.
    if (e.deltaX === 0) e.currentTarget.scrollLeft += e.deltaY;
  };

  return (
    <div className="relative flex shrink-0 items-stretch border-b border-zinc-800 bg-zinc-900">
      <div
        role="tablist"
        aria-label="Open requests"
        className="flex min-w-0 overflow-x-auto"
        onWheel={onWheel}
      >
        {tabs.map((tab) => (
          <TabItem key={tab.id} tab={tab} active={tab.id === activeId} onClose={askClose} />
        ))}
      </div>
      <button
        type="button"
        aria-label="New request tab"
        className="px-3 text-zinc-400 hover:text-zinc-100"
        onClick={newScratch}
      >
        +
      </button>
      {tabs.length > 0 && (
        <button
          type="button"
          aria-label={`All open tabs (${String(tabs.length)})`}
          aria-expanded={listing}
          title="All open tabs"
          className="ml-auto flex items-center gap-1 border-l border-zinc-800 px-3 text-xs text-zinc-400 hover:text-zinc-100"
          onClick={() => {
            setListing(!listing);
          }}
        >
          {tabs.length} ▾
        </button>
      )}
      {listing && tabs.length > 0 && (
        <OpenTabsList
          rows={openTabRows(tabs)}
          activeId={activeId}
          onPick={(id) => {
            setListing(false);
            show(id);
          }}
          onClose={askClose}
          onDismiss={dismissList}
        />
      )}
      {closing && (
        <ConfirmDialog
          title="Close without saving?"
          message="The unsaved edits in this tab are lost."
          confirmLabel="Close"
          onCancel={() => {
            setClosing(null);
          }}
          onConfirm={() => {
            close(closing);
            setClosing(null);
          }}
        />
      )}
    </div>
  );
}
