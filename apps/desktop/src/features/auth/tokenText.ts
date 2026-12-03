import type { OAuthStatus, OAuthToken } from "../../ipc";

/** Longest token name, in characters (as the backend checks). */
export const MAX_TOKEN_NAME = 100;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** A token this close to its expiry is flagged, so a long run does not fail halfway. */
export const EXPIRING_SOON_MS = 5 * MINUTE_MS;

/** valid · expiring (soon) · expired · renews (expired, refreshed on send) · unknown (no expiry). */
export type TokenStateKind = "valid" | "expiring" | "expired" | "renews" | "unknown";
export type TokenState = { kind: TokenStateKind; label: string };

/** `ms` in its two largest units ("1 d 2 h", "1 h 30 min", "3 min"). */
export function duration(ms: number): string {
  if (ms < MINUTE_MS) return "less than a minute";
  const units: [number, string][] = [
    [Math.floor(ms / DAY_MS), "d"],
    [Math.floor((ms % DAY_MS) / HOUR_MS), "h"],
    [Math.floor((ms % HOUR_MS) / MINUTE_MS), "min"],
  ];
  const first = units.findIndex(([n]) => n > 0);
  return units
    .slice(first, first + 2)
    .filter(([n]) => n > 0)
    .map(([n, unit]) => `${String(n)} ${unit}`)
    .join(" ");
}

/** Whether the token still works as of `nowMs`, and a label that says for how long. */
export function tokenState(token: OAuthToken, nowMs: number): TokenState {
  if (token.expiresAtMs === null) return { kind: "unknown", label: "No expiry given" };
  const left = token.expiresAtMs - nowMs;
  if (left > 0) {
    const kind = left <= EXPIRING_SOON_MS ? "expiring" : "valid";
    return { kind, label: `Expires in ${duration(left)}` };
  }
  const ago = `Expired ${duration(-left)} ago`;
  return token.canRefresh
    ? { kind: "renews", label: `${ago}, renewed on send` }
    : { kind: "expired", label: ago };
}

/** One line about the token a request sends with. */
export function describeStatus(status: OAuthStatus): string {
  if (status.tokens.length === 0) return "No token yet.";
  const active = status.tokens.find((t) => t.active);
  if (active === undefined) return "No token in use: pick one or get a new one.";
  return `Using “${active.name}”${active.canRefresh ? " (renewed when it expires)" : ""}.`;
}

/** A name as typed, or why it cannot be used. */
export function checkName(name: string): { name: string } | { error: string } {
  const trimmed = name.trim();
  if (trimmed === "") return { error: "A token needs a name" };
  // Code points, as the backend counts them.
  if (Array.from(trimmed).length > MAX_TOKEN_NAME)
    return { error: `A token name has at most ${String(MAX_TOKEN_NAME)} characters` };
  return { name: trimmed };
}
