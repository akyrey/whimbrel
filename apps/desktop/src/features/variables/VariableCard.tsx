import { useContext } from "react";
import { createPortal } from "react-dom";

import {
  COPY_KEY,
  EDIT_KEY,
  type VariableActions,
  actionsFor,
  copyVariable,
  editVariable,
  reachOf,
} from "./actions";
import { explain } from "./completion";
import { VariableTabContext, useVariables } from "./scope";

/** A variable being pointed at, and the box it is drawn in. */
export type Hovered = { name: string; rect: DOMRect };

type Props = Hovered & {
  /** The pointer reached the card: keep it. */
  onEnter: () => void;
  /** The pointer left the card: hide it soon. */
  onLeave: () => void;
  /** An action opened something else: hide it now. */
  onDone: () => void;
};

const GAP_PX = 4;
const MARGIN_PX = 8;
const WIDTH_PX = 384;
const NO_ACTIONS: VariableActions = { copy: null, edit: null };

/** The value of a variable (secrets masked), where it comes from, and buttons to copy it and
 * to open where it is edited. Under `rect`; the pointer can move onto it. */
export function VariableCard({ name, rect, onEnter, onLeave, onDone }: Props) {
  const variables = useVariables();
  const tab = useContext(VariableTabContext);
  const { known, value, note } = explain(name, variables);
  const variable = variables.find((v) => v.name === name);
  const actions = tab === null ? NO_ACTIONS : actionsFor(variable, reachOf(tab));
  const left = Math.max(MARGIN_PX, Math.min(rect.left, window.innerWidth - WIDTH_PX - MARGIN_PX));
  return createPortal(
    <div
      role="dialog"
      aria-label={`Variable ${name}`}
      style={{ left, top: rect.bottom + GAP_PX, maxWidth: WIDTH_PX }}
      className="fixed z-50 flex flex-col gap-0.5 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs shadow-lg"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <span className={`font-mono font-semibold ${known ? "text-sky-300" : "text-rose-300"}`}>
        {name}
      </span>
      {value !== null && (
        <span className="select-text break-all font-mono text-zinc-100">
          {value === "" ? <em className="text-zinc-500">empty</em> : value}
        </span>
      )}
      <span className="text-zinc-400">{note}</span>
      {tab !== null && (actions.copy !== null || actions.edit !== null) && (
        <div className="mt-1 flex gap-1 border-t border-zinc-800 pt-1">
          {actions.copy !== null && variable !== undefined && (
            <CardButton
              label="Copy value"
              shortcut={COPY_KEY}
              onClick={() => void copyVariable(tab, variable, actions.copy ?? "plain")}
            />
          )}
          {actions.edit !== null && (
            <CardButton
              label={actions.edit.label}
              shortcut={EDIT_KEY}
              onClick={() => {
                if (actions.edit) editVariable(tab, actions.edit.place);
                onDone();
              }}
            />
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

type CardButtonProps = {
  label: string;
  /** The key that does the same on a focused variable chip. */
  shortcut: string;
  onClick: () => void;
};

function CardButton({ label, shortcut, onClick }: CardButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-sky-300 hover:bg-zinc-800 hover:text-sky-200"
      onClick={onClick}
    >
      {label}
      <kbd className="rounded border border-zinc-700 px-1 text-[10px] uppercase text-zinc-500">
        {shortcut}
      </kbd>
    </button>
  );
}
