import { useId } from "react";

import type { EnvironmentColor } from "../../ipc";
import { ENVIRONMENT_COLORS, dotClass } from "./colors";

type Props = {
  value: EnvironmentColor | null;
  onChange: (color: EnvironmentColor | null) => void;
};

const SWATCH =
  "flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-zinc-900 peer-checked:ring-2 peer-checked:ring-zinc-100 peer-focus-visible:outline-2 peer-focus-visible:outline-sky-500";

/** Radio swatches for an environment's colour, with "None" first (D-H32). */
export function ColorPicker({ value, onChange }: Props) {
  const name = useId();
  const choices = [{ value: null, label: "None" }, ...ENVIRONMENT_COLORS];
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3 text-sm">
        <span id={`${name}-label`}>Colour</span>
        <div role="radiogroup" aria-labelledby={`${name}-label`} className="flex gap-2">
          {choices.map((choice) => (
            <label key={choice.label} title={choice.label} className="cursor-pointer">
              <input
                type="radio"
                name={name}
                aria-label={choice.label}
                className="peer sr-only"
                checked={value === choice.value}
                onChange={() => {
                  onChange(choice.value);
                }}
              />
              <span
                className={`${SWATCH} ${choice.value === null ? "border border-dashed border-zinc-500" : dotClass(choice.value)}`}
              />
            </label>
          ))}
        </div>
      </div>
      <p className="text-xs text-zinc-500">
        Shown in the picker, beside the URL and as a band above it. Protected environments without a
        colour show in red.
      </p>
    </div>
  );
}
