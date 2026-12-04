import { useContext } from "react";

import type { Tab } from "../tabs/model";
import { COPY_KEY, EDIT_KEY, actionsFor, reachOf, runKey } from "./actions";
import { describe, namesIn } from "./completion";
import { VariableTabContext, useVariables } from "./scope";
import { useHoverCard } from "./useHoverCard";
import { VariableCard } from "./VariableCard";

/** The texts of a request that hold variables. */
function textsOf(tab: Tab): string[] {
  const r = tab.draft.request;
  const body =
    r.body.type === "text"
      ? [r.body.text]
      : r.body.type === "file"
        ? [r.body.path]
        : r.body.type === "none"
          ? []
          : r.body.fields.flatMap((f) => [f.name, f.value]);
  return [r.url, ...r.headers.flatMap((h) => [h.name, h.value]), ...body];
}

/** The variables the request uses; hovering one shows its value and where it comes from, with
 * buttons to copy it and to edit it; a focused one copies with C and edits with E. */
export function UsedVariables({ tab }: { tab: Tab }) {
  const variables = useVariables();
  const { hovered, show, hide, hideSoon, keep } = useHoverCard();
  const scopeTab = useContext(VariableTabContext);
  const names = [...new Set(textsOf(tab).flatMap(namesIn))];
  if (names.length === 0) return null;
  return (
    <ul aria-label="Variables used" className="flex flex-wrap gap-1 text-xs">
      {names.map((name) => {
        const { text, known } = describe(name, variables);
        return (
          <li
            key={name}
            tabIndex={0}
            aria-label={text}
            onMouseEnter={(e) => {
              show({ name, rect: e.currentTarget.getBoundingClientRect() });
            }}
            onFocus={(e) => {
              show({ name, rect: e.currentTarget.getBoundingClientRect() });
            }}
            onMouseLeave={hideSoon}
            onBlur={hideSoon}
            aria-keyshortcuts={`${COPY_KEY} ${EDIT_KEY}`}
            onKeyDown={(e) => {
              if (e.key === "Escape" && hovered !== null) {
                e.stopPropagation();
                hide();
                return;
              }
              if (scopeTab === null || e.metaKey || e.ctrlKey || e.altKey) return;
              const variable = variables.find((v) => v.name === name);
              const actions = actionsFor(variable, reachOf(scopeTab));
              if (!runKey(e.key, scopeTab, variable, actions)) return;
              e.preventDefault();
              if (e.key.toLowerCase() === EDIT_KEY) hide();
            }}
            className={`rounded px-1.5 py-0.5 font-mono ${known ? "bg-zinc-800 text-zinc-300" : "bg-rose-950 text-rose-300"}`}
          >
            {name}
          </li>
        );
      })}
      {hovered && <VariableCard {...hovered} onEnter={keep} onLeave={hideSoon} onDone={hide} />}
    </ul>
  );
}
