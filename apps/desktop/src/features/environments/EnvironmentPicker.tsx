import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import type { EnvironmentEntry } from "../../ipc";
import { CheckIcon, ChevronDownIcon, GearIcon } from "../shell/icons";
import { outlineClass, shownColor } from "./colors";
import { ColorDot, EnvironmentLabel } from "./EnvironmentLabel";
import { useEnvironmentEditor } from "./environmentEditorStore";
import { NO_ENVIRONMENTS, useEnvironments } from "./environmentsStore";

const NONE_LABEL = "No environment";

type Option = EnvironmentEntry | null;

const optionId = (root: string, index: number): string => `environment-option:${root}:${index}`;

/** The next highlighted option for a navigation key, or `undefined` for any other key. */
function moved(key: string, from: number, count: number): number | undefined {
  switch (key) {
    case "ArrowDown":
      return Math.min(from + 1, count - 1);
    case "ArrowUp":
      return Math.max(from - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return undefined;
  }
}

function OptionRow({ option }: { option: Option }) {
  if (option === null) {
    return (
      <>
        <ColorDot color={null} />
        <span className="italic text-zinc-400">{NONE_LABEL}</span>
      </>
    );
  }
  return <EnvironmentLabel environment={{ ...option, name: option.name ?? option.id }} />;
}

type ListProps = {
  root: string;
  options: Option[];
  activeId: string | null;
  onChoose: (id: string | null) => void;
  onDismiss: (refocus: boolean) => void;
};

/** The open list: a listbox driven from the keyboard with an active descendant. */
function EnvironmentList({ root, options, activeId, onChoose, onDismiss }: ListProps) {
  const list = useRef<HTMLUListElement>(null);
  const selectedIndex = Math.max(
    options.findIndex((o) => (o?.id ?? null) === activeId),
    0,
  );
  const [highlight, setHighlight] = useState(selectedIndex);
  useEffect(() => {
    list.current?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const next = moved(e.key, highlight, options.length);
    if (next !== undefined) {
      e.preventDefault();
      setHighlight(next);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChoose(options[highlight]?.id ?? null);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onDismiss(true);
    } else if (e.key === "Tab") {
      onDismiss(false);
    }
  };

  return (
    <ul
      ref={list}
      role="listbox"
      aria-label="Environments"
      tabIndex={-1}
      aria-activedescendant={optionId(root, highlight)}
      onKeyDown={onKeyDown}
      className="absolute inset-x-2 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-zinc-700 bg-zinc-900 p-1 text-xs shadow-lg shadow-black/40 outline-none"
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        const color = shownColor(option);
        return (
          <li
            key={option?.id ?? ""}
            id={optionId(root, index)}
            role="option"
            aria-selected={selected}
            data-color={color ?? undefined}
            className={`flex cursor-default items-center gap-2 rounded px-2 py-1.5 ${index === highlight ? "bg-zinc-800 text-zinc-100" : "text-zinc-300"}`}
            onMouseEnter={() => {
              setHighlight(index);
            }}
            onClick={() => {
              onChoose(option?.id ?? null);
            }}
          >
            <OptionRow option={option} />
            {selected && <CheckIcon className="ml-auto size-3.5 shrink-0 text-zinc-400" />}
          </li>
        );
      })}
    </ul>
  );
}

/** Closes the list when a pointer goes down outside `container`. */
function useDismissOutside(open: boolean, container: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) {
        useEnvironments.getState().setPickerOpen(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, container]);
}

/** A collection's active environment: its colour and lock, and a list to change it (D-H32). */
export function EnvironmentPicker({ root }: { root: string }) {
  const entries = useEnvironments((s) => s.entries[root] ?? NO_ENVIRONMENTS);
  const activeId = useEnvironments((s) => s.active[root] ?? null);
  const open = useEnvironments((s) => s.pickerOpen === root);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useDismissOutside(open, container);

  const usable = entries.filter((e) => e.error === null);
  const current = usable.find((e) => e.id === activeId) ?? null;
  const name = current ? (current.name ?? current.id) : NONE_LABEL;
  const color = shownColor(current);
  const { setActive, setPickerOpen } = useEnvironments.getState();

  const dismiss = (refocus: boolean) => {
    setPickerOpen(null);
    if (refocus) trigger.current?.focus();
  };

  return (
    <div ref={container} className="relative flex items-center gap-1 px-2 pb-1">
      <button
        ref={trigger}
        type="button"
        aria-label={`Environment (${name})`}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-color={color ?? undefined}
        title={current?.protected ? "Protected: sending asks first" : "Change the environment"}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-md border px-2 py-1 text-left text-xs text-zinc-200 hover:bg-zinc-800 ${outlineClass(color)}`}
        onClick={() => {
          setPickerOpen(open ? null : root);
        }}
      >
        {current ? (
          <EnvironmentLabel environment={{ ...current, name }} />
        ) : (
          <OptionRow option={null} />
        )}
        <ChevronDownIcon className="ml-auto size-3.5 shrink-0 text-zinc-400" />
      </button>
      <button
        type="button"
        aria-label="Edit environments"
        title="Environments, secrets and variables"
        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={() => {
          useEnvironmentEditor.getState().open({ root });
        }}
      >
        <GearIcon />
      </button>
      {open && (
        <EnvironmentList
          root={root}
          options={[null, ...usable]}
          activeId={activeId}
          onChoose={(id) => {
            setActive(root, id);
            dismiss(true);
          }}
          onDismiss={dismiss}
        />
      )}
    </div>
  );
}
