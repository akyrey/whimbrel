import { toast } from "@roost/ui";

import { toAppError } from "../../ipc";
import { useCollections } from "../collections/collectionsStore";
import { saveTab } from "./saveTab";
import { useTabs } from "./tabsStore";

/** Saves the active tab; a scratch tab goes to the top of the first open collection. */
export async function saveActive(): Promise<void> {
  const id = useTabs.getState().activeId;
  if (!id) return;
  const tab = useTabs.getState().tabs.find((t) => t.id === id);
  const firstRoot = Object.keys(useCollections.getState().views)[0];
  if (tab?.file === null && firstRoot === undefined) {
    toast.info("Open or create a collection to save this request in.");
    return;
  }
  try {
    const saved = await saveTab(
      id,
      firstRoot === undefined ? undefined : { root: firstRoot, path: "" },
    );
    if (!saved) return;
    const root = useTabs.getState().tabs.find((t) => t.id === useTabs.getState().activeId)
      ?.file?.root;
    if (root) await useCollections.getState().refresh(root);
  } catch (caught) {
    const error = toAppError(caught);
    toast.error(
      error.code === "conflict"
        ? "The file changed on disk since it was opened; it is shown again in a moment."
        : `Could not save: ${error.message}`,
    );
  }
}
