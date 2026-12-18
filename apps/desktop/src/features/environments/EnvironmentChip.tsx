import type { EnvironmentEntry } from "../../ipc";
import { useSidebar } from "../layout/sidebarStore";
import { dotClass, outlineClass, shownColor } from "./colors";
import { EnvironmentLabel } from "./EnvironmentLabel";
import { useEnvironments } from "./environmentsStore";

function useActiveEntry(root: string | undefined): EnvironmentEntry | undefined {
  return useEnvironments((s) =>
    root === undefined ? undefined : s.entries[root]?.find((e) => e.id === s.active[root]),
  );
}

/** Where the request goes: the collection's active environment in its colour, protected ones
 * red unless coloured otherwise (task 9.6, D-H32). Clicking it opens the sidebar's list. */
export function EnvironmentChip({ root }: { root: string | undefined }) {
  const entry = useActiveEntry(root);
  if (root === undefined) return null;
  const name = entry ? (entry.name ?? entry.id) : "No environment";
  const color = shownColor(entry);
  const tone = entry ? `${outlineClass(color)} text-zinc-100` : "border-zinc-800 text-zinc-500";
  return (
    <button
      type="button"
      aria-label={`Environment: ${name}`}
      data-color={color ?? undefined}
      title={entry?.protected ? "Protected: sending asks first" : "Change the environment"}
      className={`flex max-w-48 shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}
      onClick={() => {
        useSidebar.getState().show("collections");
        useEnvironments.getState().setPickerOpen(root);
      }}
    >
      {entry ? <EnvironmentLabel environment={{ ...entry, name }} /> : name}
    </button>
  );
}

/** A thin band in the environment's colour across the request, so a coloured environment
 * (production, say) is hard to miss. Nothing without a colour. */
export function EnvironmentStripe({ root }: { root: string | undefined }) {
  const color = shownColor(useActiveEntry(root));
  if (color === null) return null;
  return <div aria-hidden="true" className={`h-1 rounded-full ${dotClass(color)}`} />;
}
