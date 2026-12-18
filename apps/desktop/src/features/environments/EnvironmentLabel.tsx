import type { EnvironmentColor } from "../../ipc";
import { LockIcon } from "../shell/icons";
import { type Marked, dotClass, shownColor } from "./colors";

/** A round swatch of the colour, or an empty ring without one. */
export function ColorDot({ color }: { color: EnvironmentColor | null }) {
  const fill = color === null ? "border border-zinc-600" : dotClass(color);
  return (
    <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${fill}`} />
  );
}

/** The colour swatch, the name and, when protected, a lock. */
export function EnvironmentLabel({ environment }: { environment: Marked & { name: string } }) {
  return (
    <>
      <ColorDot color={shownColor(environment)} />
      <span className="min-w-0 truncate">{environment.name}</span>
      {environment.protected && <LockIcon label="Protected" className="size-3 shrink-0" />}
    </>
  );
}
