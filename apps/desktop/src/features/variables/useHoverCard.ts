import { useCallback, useEffect, useRef, useState } from "react";

import type { Hovered } from "./VariableCard";

/** Long enough to cross the gap between a variable and its card, short enough to feel direct. */
export const HIDE_DELAY_MS = 200;

/** The variable whose card is shown. Leaving the variable hides the card after a short delay,
 * so the pointer can move onto it; `keep` (the pointer reached the card) cancels that. */
export function useHoverCard() {
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const keep = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const show = useCallback(
    (next: Hovered) => {
      keep();
      setHovered(next);
    },
    [keep],
  );
  const hide = useCallback(() => {
    keep();
    setHovered(null);
  }, [keep]);
  const hideSoon = useCallback(() => {
    keep();
    timer.current = setTimeout(() => {
      timer.current = null;
      setHovered(null);
    }, HIDE_DELAY_MS);
  }, [keep]);

  useEffect(() => keep, [keep]);
  return { hovered, show, hide, hideSoon, keep };
}
