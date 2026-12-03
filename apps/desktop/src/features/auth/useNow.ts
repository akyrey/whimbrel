import { useEffect, useState } from "react";

/** How often expiry labels are brought up to date. */
const NOW_TICK_MS = 30_000;

/** The current time, updated every `tickMs`, so expiry labels move on their own. */
export function useNow(tickMs: number = NOW_TICK_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, tickMs);
    return () => {
      clearInterval(timer);
    };
  }, [tickMs]);
  return now;
}
