/** What a variable's hover card can do: copy its value, and open where it is defined. */
import { toast } from "@roost/ui";

import { type ScopeVariable, secretCopy, toAppError } from "../../ipc";
import { useEnvironmentEditor } from "../environments/environmentEditorStore";
import { activeEnvironment } from "../environments/environmentsStore";
import { useSections } from "../request/sections";
import type { Tab } from "../tabs/model";
import { rootOf } from "../tabs/tabsStore";

/** `plain`: the value is here; `secret`: the backend copies it from the keychain. */
export type CopyKind = "plain" | "secret";

/** Where a variable is edited (or would be defined). */
export type EditPlace = "environment" | "collection" | "request";

export type VariableActions = {
  copy: CopyKind | null;
  edit: { place: EditPlace; label: string } | null;
};

/** What the request can reach: a collection, and an environment in use in it. */
export type Reach = { collection: boolean; environment: boolean };

const EDIT_LABEL: Readonly<Record<EditPlace, string>> = {
  environment: "Edit in environment",
  collection: "Edit collection variables",
  request: "Edit request variables",
};

const DEFINE_LABEL: Readonly<Record<EditPlace, string>> = {
  environment: "Define in environment",
  collection: "Define in collection variables",
  request: "Define in request variables",
};

/** Where a variable that is not defined would be added. */
function definePlace(reach: Reach): EditPlace {
  if (reach.environment) return "environment";
  return reach.collection ? "collection" : "request";
}

function editPlace(source: ScopeVariable["source"]): EditPlace | null {
  switch (source) {
    case "environment":
    case "local":
      return "environment";
    case "collection":
      return "collection";
    case "request":
      return "request";
    // Captures are cleared, not edited; examples and generated values have no editor here.
    case "runtime":
    case "example":
    case "dynamic":
      return null;
  }
}

function copyKind(variable: ScopeVariable): CopyKind | null {
  if (variable.secret) return variable.set ? "secret" : null;
  return variable.value === null ? null : "plain";
}

/** The actions for `variable` (`undefined`: not defined in this request's scope). Pure. */
export function actionsFor(variable: ScopeVariable | undefined, reach: Reach): VariableActions {
  if (variable === undefined) {
    const place = definePlace(reach);
    return { copy: null, edit: { place, label: DEFINE_LABEL[place] } };
  }
  const place = editPlace(variable.source);
  const unset = variable.secret && !variable.set;
  return {
    copy: copyKind(variable),
    edit:
      place === null ? null : { place, label: unset ? "Set in environment" : EDIT_LABEL[place] },
  };
}

/** What `tab` can reach, for `actionsFor`. */
export function reachOf(tab: Tab): Reach {
  const root = rootOf(tab);
  return { collection: root !== undefined, environment: activeEnvironment(root) !== null };
}

/** Puts the value on the clipboard: a plain one from here, a secret by the backend (D-H30). */
export async function copyVariable(tab: Tab, variable: ScopeVariable, kind: CopyKind) {
  try {
    if (kind === "plain") {
      await navigator.clipboard.writeText(variable.value ?? "");
    } else {
      const root = rootOf(tab);
      const environment = activeEnvironment(root)?.id;
      if (root === undefined || environment === undefined) {
        throw new Error("No environment holds this secret");
      }
      await secretCopy(root, environment, variable.name);
    }
    toast.success(`Copied ${variable.name}`);
  } catch (caught) {
    toast.error(`Could not copy ${variable.name}: ${toAppError(caught).message}`);
  }
}

/** Keys a focused variable answers to, shown on its card's buttons. */
export const COPY_KEY = "c";
export const EDIT_KEY = "e";

/** Runs the action `key` stands for, if the variable offers it; returns whether it did. */
export function runKey(
  key: string,
  tab: Tab,
  variable: ScopeVariable | undefined,
  actions: VariableActions,
): boolean {
  const pressed = key.toLowerCase();
  if (pressed === COPY_KEY && actions.copy !== null && variable !== undefined) {
    void copyVariable(tab, variable, actions.copy);
    return true;
  }
  if (pressed === EDIT_KEY && actions.edit !== null) {
    editVariable(tab, actions.edit.place);
    return true;
  }
  return false;
}

/** Opens where the variable is edited: the environment editor, or the request's Variables tab. */
export function editVariable(tab: Tab, place: EditPlace): void {
  const root = rootOf(tab);
  if (place === "request" || root === undefined) {
    useSections.getState().choose(tab.id, "variables");
    return;
  }
  useEnvironmentEditor.getState().open({
    root,
    selected: place === "collection" ? null : (activeEnvironment(root)?.id ?? null),
  });
}
