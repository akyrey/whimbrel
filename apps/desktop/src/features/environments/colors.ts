import type { EnvironmentColor, EnvironmentEntry } from "../../ipc";

/** The colours an environment can carry (D-H32), in the order the editor offers them. */
export const ENVIRONMENT_COLORS: readonly { value: EnvironmentColor; label: string }[] = [
  { value: "red", label: "Red" },
  { value: "amber", label: "Amber" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
  { value: "purple", label: "Purple" },
  { value: "gray", label: "Gray" },
];

/** Full class names, so Tailwind finds them; only scales the light theme mirrors. */
const DOT: Record<EnvironmentColor, string> = {
  red: "bg-rose-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  blue: "bg-sky-500",
  purple: "bg-violet-500",
  gray: "bg-zinc-500",
};

const OUTLINE: Record<EnvironmentColor, string> = {
  red: "border-rose-500/70 bg-rose-500/15",
  amber: "border-amber-500/70 bg-amber-500/15",
  green: "border-emerald-500/70 bg-emerald-500/15",
  blue: "border-sky-500/70 bg-sky-500/15",
  purple: "border-violet-500/70 bg-violet-500/15",
  gray: "border-zinc-500/70 bg-zinc-500/15",
};

export type Marked = Pick<EnvironmentEntry, "color" | "protected">;

/** The colour an environment shows: its own, else red when protected, else none. */
export function shownColor(environment: Marked | null | undefined): EnvironmentColor | null {
  if (!environment) return null;
  return environment.color ?? (environment.protected ? "red" : null);
}

export const dotClass = (color: EnvironmentColor): string => DOT[color];

/** Border and tint for a control that shows the environment, neutral without a colour. */
export function outlineClass(color: EnvironmentColor | null): string {
  return color === null ? "border-zinc-700" : OUTLINE[color];
}
