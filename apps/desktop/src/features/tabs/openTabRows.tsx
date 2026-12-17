import type { OpenTabRow } from "@roost/ui";

import { methodClass } from "../collections/methodClass";
import { type Tab, isDirty } from "./model";

/** Where a tab's request lives, to tell apart tabs with the same name. */
const placeOf = (tab: Tab): string => tab.file?.path ?? "Not saved";

/** Whimbrel's tabs as rows of Roost's open tabs list: the method as marker, the file as detail,
 * and the URL as something more to search. */
export function openTabRows(tabs: readonly Tab[]): OpenTabRow[] {
  return tabs.map((tab) => {
    const { method, url } = tab.draft.request;
    return {
      id: tab.id,
      title: tab.draft.name,
      detail: placeOf(tab),
      marker: <span className={methodClass(method)}>{method}</span>,
      dirty: isDirty(tab),
      keywords: [url],
    };
  });
}
