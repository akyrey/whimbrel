import type { OAuthStatus, OAuthToken } from "../../ipc";
import { MAX_TOKEN_NAME, checkName, describeStatus, tokenState } from "./tokenText";

const MINUTE = 60_000;

const token = (over: Partial<OAuthToken> = {}): OAuthToken => ({
  id: "a",
  name: "Alice",
  obtainedAtMs: 0,
  expiresAtMs: null,
  scope: null,
  canRefresh: false,
  active: false,
  ...over,
});

const status = (tokens: OAuthToken[]): OAuthStatus => ({
  configured: true,
  grant: "client_credentials",
  hasToken: tokens.some((t) => t.active),
  expiresAtMs: null,
  scope: null,
  canRefresh: false,
  tokens,
});

describe("token text", () => {
  it("tells a valid token from one expiring soon, an expired one and one that renews", () => {
    const now = 1_000 * MINUTE;
    const at = (minutes: number, canRefresh = false) =>
      tokenState(token({ expiresAtMs: now + minutes * MINUTE, canRefresh }), now);

    expect(at(90)).toEqual({ kind: "valid", label: "Expires in 1 h 30 min" });
    expect(at(3)).toEqual({ kind: "expiring", label: "Expires in 3 min" });
    expect(at(0.5)).toEqual({ kind: "expiring", label: "Expires in less than a minute" });
    expect(at(-2)).toEqual({ kind: "expired", label: "Expired 2 min ago" });
    expect(at(-60 * 26)).toEqual({ kind: "expired", label: "Expired 1 d 2 h ago" });
    expect(at(-2, true)).toEqual({ kind: "renews", label: "Expired 2 min ago, renewed on send" });
    expect(tokenState(token(), now)).toEqual({ kind: "unknown", label: "No expiry given" });
  });

  it("describes no tokens, none in use, and the one in use", () => {
    expect(describeStatus(status([]))).toBe("No token yet.");
    expect(describeStatus(status([token()]))).toMatch(/^No token in use/);
    expect(describeStatus(status([token({ active: true, canRefresh: true })]))).toBe(
      "Using “Alice” (renewed when it expires).",
    );
  });

  it("trims names and refuses empty or long ones", () => {
    expect(checkName("  Ops ")).toEqual({ name: "Ops" });
    expect(checkName("  ")).toEqual({ error: "A token needs a name" });
    expect(checkName("x".repeat(MAX_TOKEN_NAME + 1))).toHaveProperty("error");
    expect(checkName("é".repeat(MAX_TOKEN_NAME))).toHaveProperty("name");
  });
});
