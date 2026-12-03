import type { OAuthToken } from "../../ipc";
import { type TokenStateKind, tokenState } from "./tokenText";

const TONE: Readonly<Record<TokenStateKind, string>> = {
  valid: "border-emerald-700 text-emerald-300",
  expiring: "border-amber-600 text-amber-300",
  expired: "border-rose-700 text-rose-300",
  renews: "border-sky-700 text-sky-300",
  unknown: "border-zinc-700 text-zinc-400",
};

const DOT: Readonly<Record<TokenStateKind, string>> = {
  valid: "bg-emerald-400",
  expiring: "bg-amber-400",
  expired: "bg-rose-400",
  renews: "bg-sky-400",
  unknown: "bg-zinc-500",
};

/** Whether the token still works: green, amber when it expires soon, rose once expired, sky
 * when it is renewed on send. The exact time is in the tooltip. */
export function TokenBadge({ token, nowMs }: { token: OAuthToken; nowMs: number }) {
  const state = tokenState(token, nowMs);
  const exact =
    token.expiresAtMs === null ? undefined : new Date(token.expiresAtMs).toLocaleString();
  return (
    <span
      aria-label="Token expiry"
      title={exact}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs ${TONE[state.kind]}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${DOT[state.kind]}`} />
      {state.label}
    </span>
  );
}
