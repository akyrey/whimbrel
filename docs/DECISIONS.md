# Decision log

Append-only, same format as Dunlin's. Entries marked **Proposed** need confirmation before
Phase 0 starts. Dunlin's decisions D-001 (Tauri 2), D-003-style tagged wire values where needed,
D-010 (ts-rs), D-011 (E2E against mocked IPC), D-025 (settings JSON), D-035/D-036/D-037
(packaging, updates, signing) apply here unless superseded.

---

## D-H01 Product name (2026-11-18)

**Outcome.** **Whimbrel** chosen. Crate prefix `wbl-`, bundle id `dev.whimbrel.desktop`,
repository `akyrey/whimbrel`.


**Context.** The repository is `postman-clone`, which cannot be the product name. A shorebird
pairs with Dunlin. Checked 2026-11-18 on crates.io (`<name>` and `<name>-core`) and GitHub:

| Name | crates.io | Notable clash |
|---|---|---|
| **Whimbrel** | free | none (largest GitHub repo has 2 stars) |
| Willet | free | a small language project, 6 stars |
| Avocet | free | `avocet-shores` Laravel packages (unrelated) |
| Sanderling | free | Arcitectus/Sanderling, an EVE Online bot API framework, 336 stars |
| Plover | free | Open Steno Project's Plover, 2.6k stars: avoid |
| Godwit, Turnstone, Curlew, Knot, Stint, Redshank, Snipe | taken | — |

**Recommendation.** Whimbrel. Crate prefix `wbl-`, bundle id `dev.whimbrel.desktop`.
**Consequences.** Bundle id, keychain service name and updater URL depend on it. Until it is
confirmed the docs use the placeholder prefix `hc-`. Check the domain and trademark before the
first public release.

## D-H02 Where the shared code lives (2026-11-18) — superseded by D-H09

**Context.** The editor, grid, palette, updater and signing must be shared, and they will change
a lot while being extracted.
**Options considered.** (a) One monorepo with both apps. (b) Pin Dunlin's repo by git tag.
(c) Copy and diverge.
**Decision.** (a): the Dunlin repository (`akyrey/dunlin`) becomes the monorepo. It keeps its
history, CI, release secrets and issues. Layout after Phase 0:

```
apps/dunlin/            (was apps/desktop)
apps/<new-app>/         this app: src-tauri + src
crates/dbc-*            Dunlin crates, unchanged
crates/desk-*           shared Rust: desk-shell (updater, logging), desk-keychain
crates/hc-*             this app's crates
packages/desk-*         shared frontend packages (pnpm workspace)
docs/                   Dunlin docs, unchanged
docs/<new-app>/         these docs, moved from postman-clone
.github/workflows/      ci.yml runs both; release-app.yml is reusable, one tag prefix per app
```

**Consequences.** Tags become `dunlin-vX.Y.Z` and `<app>-vX.Y.Z`. Each app's updater
`latest.json` must point at its own latest release, so it cannot use GitHub's
`releases/latest`. The endpoint becomes a fixed per-app release such as
`<app>-latest/latest.json`, which the release workflow updates. **Verify** in Phase 0;
installed Dunlin copies keep reading the old URL, so Dunlin's endpoint must stay valid
across the switch. The repo may be renamed later; GitHub redirects the old URL.

## D-H03 Collections are TOML, one request per file (2026-11-18)

**Context.** Candidates: `.http` (REST Client), Bruno's `.bru`, YAML, JSON, TOML.
**Decision.** TOML per request, edited with `toml_edit` to preserve comments and unknown keys.
`.http` and Postman v2.1 as import/export only.
**Consequences.** Multi-line bodies use `'''` literals; large bodies go to sidecar files.
`.http` cannot express auth inheritance, captures or assertions, which is why it is not the
primary format.

## D-H04 Secrets: names in files, values in the keychain (2026-11-18)

**Context.** The point of the product is that a committed collection is safe to push.
**Decision.** Environments list secret names; values live in the OS keychain keyed by
(collection id, environment, name). Git-ignored `.local/` overrides are allowed for
non-secret per-user values. Resolved requests carry secret spans for redaction.
**Consequences.** Cloning a collection on a new machine requires entering secrets once; the app
lists missing ones. Same Linux keyring requirement as Dunlin (D-035). The values share one
keychain item (D-H28).

## D-H05 OpenAPI: one normalised model, parser library to be spiked (Proposed, 2026-11-18)

**Context.** Generation, browsing and re-import diffing must handle five spec lines. Few Rust
crates cover 3.2.
**Decision.** Own normalised model (3.2 superset) in `hc-openapi`. Spike `roas` for parsing; fall
back to our own serde model.
**Consequences.** Upconversion code per version, tested by fixtures.

## D-H06 No scripting engine in v1 (2026-11-18)

**Context.** Postman's JS sandbox is the main source of complexity and of untrusted code running
from a cloned repo.
**Decision.** Declarative captures and assertions only.
**Consequences.** Some Postman collections import without their scripts (reported per request).
Revisit with an embedded, sandboxed engine (e.g. `rquickjs`) only if captures prove too weak.

## D-H07 The app does not run git (2026-11-18)

**Decision.** Read and write files; watch for external changes. No commit/pull/push UI.
**Consequences.** No `git2`/`gix` dependency. A read-only "modified since HEAD" marker may come
later.

## D-H08 Saved examples are overlays stored in the request file (2026-11-18)

**Context.** Users want to save a set of request inputs ("Example A") and reuse it later. OpenAPI
documents also carry named `examples` per parameter and body.
**Decision.** A request has zero or more named examples, each an *overlay* on the base request
(variables, path params, query, headers, body), stored as `[[examples]]` in the request's own
file. Applying one never mutates the base request. Bodies over a size threshold go to a sidecar
file. Examples may reference secrets by `{{name}}` but never contain values.
**Consequences.** Changing the base request (a new header, a new URL) reaches every example
unless that example overrides it. One file per request still holds everything about it, so a
merge stays local.

## D-H09 Three repositories: Roost (shared kit), Dunlin, Whimbrel (2026-11-18)

**Context.** Supersedes D-H02. The apps should stay in separate repositories, each with its own
history, issues and releases.
**Decision.** A new public repository, `akyrey/roost`, holds the shared Rust crates
(`roost-shell`, `roost-keychain`), the frontend packages (`@roost/ui`, `editor`, `grid`,
`palette`, `shortcuts`, `updates`) and a reusable `release-app.yml` workflow. Dunlin and
Whimbrel depend on it by git tag: Cargo `git` + `tag`, and pnpm
`github:akyrey/roost#<tag>&path:/packages/<pkg>`. None of it is published to crates.io or npm.
Frontend packages ship TS source, and shared libraries are peer dependencies. Extracted
files keep their history (`git filter-repo`). The name "Roost" is not taken by any `roost-*`
crate or `@roost/*` npm package that we would use; the crate `roost` itself is taken, which
does not matter because nothing is published.
**Consequences.**
- Each app releases from its own repository, so `releases/latest/download/latest.json` keeps
  working, and the per-app updater-endpoint problem in D-H02 goes away.
- Kit changes need a Roost tag before an app's CI can use them. Local work uses the
  `link-roost` scripts.
- Kit tests run in Roost's CI, app tests in each app's. A kit change can break an app only
  when that app bumps the tag, and the bump PR's CI catches it.
- Roost follows semver. While the kit is churning (0.x), any minor bump may break the apps.
- A reusable workflow from another repository needs that repository to be public, or access
  granted from it. Roost is public.
- Updater keys stay per app (Whimbrel gets a new pair). Signing secrets are set in each app's
  repository and passed with `secrets: inherit`.

## D-H10 Phase 1 timings: time to headers and total only (2026-11-18)

**Context.** Phase 1's spike: can reqwest report DNS, connect and TLS times (FR-3.1)? reqwest
0.13 has no per-phase timing API: its connector is internal, and `Response` exposes no
connection info beyond the remote address.
**Decision.** `wbl-http` reports the time to the response headers and the total. A breakdown
waits for Phase 4, where it would need our own `hyper-util` connector that wraps DNS, TCP and
rustls and times each step, and reqwest's pool and redirects rebuilt on top of it.
**Consequences.** (Breakdown done in D-H20.) The response panel shows "headers after X ms, total Y ms" until then. Phase 4
decides whether the breakdown is worth owning the connector.

## D-H11 HTTP errors: stable codes, messages without the URL (2026-11-18)

**Context.** reqwest's error text includes the full URL, which may carry an API key in its
query string, and errors are shown, logged by code and kept in history.
**Decision.** `wbl-http` classifies errors into `invalid_request`, `connect`, `tls`, `timeout`,
`redirect`, `body`, `cancelled` and `http`, and builds the message from the error's kind and its
causes, never its Display. TLS failures arrive as connection errors; they are recognised by
their causes (certificate, handshake). An HTTP error status is a response, not an error.
**Consequences.** A message can be less specific than reqwest's. The TLS check is a heuristic,
covered by a network test against a self-signed host (`--ignored`).

## D-H12 Variables resolve in the backend; the frontend never holds a secret value (2026-11-18)

**Context.** Previews, sending and the save guard all need secret values; the webview is the
part most exposed to what a response contains.
**Decision.** The frontend sends the request as written, with the collection, environment and
example; the backend lays the example over it, resolves variables (secrets from the
keychain), sends, and masks secrets in previews. Secret values travel only one way: from the
editor's password field to `secret_set`. Saving refuses text holding the value of any of the
collection's secrets, unless the user confirms (D-H26). Example overlays are computed by `wbl-core` through two pure commands,
so the rules exist once.
**Consequences.** Variable autocomplete and hover (Phase 8) will need names and plain values
from the backend, secrets masked. A response that echoes a secret shows it: that is the
server's answer, not a store of ours.

## D-H13 Large bodies: 10 MB in memory, the rest on disk; long text shown raw and unwrapped (2026-11-19)

**Context.** FR-3.5 and Phase 4's acceptance: a 10 MB JSON body must show without freezing the
window. Pretty-printing, building a table and wrapping one long line all block the main thread.
**Decision.** The engine keeps up to 10 MB in memory; a longer body is written whole to the
app's cache (emptied at start) and its first 1 MB is shown, with "Save to file". The frontend
pretty-prints and offers the table view only up to 2 MB, and does not wrap text longer than
that: a compact 10 MB JSON body is one line, and wrapping it made the editor lay it out at once
(over a second); unwrapped, the longest task is under 100 ms.
**Consequences.** Bodies between 2 and 10 MB show raw, on one line when the server sent one.
Pretty-printing them would need the work off the main thread (a worker, or the backend).

## D-H14 OpenAPI: our own reader over untyped values; YAML with yaml-rust2 (2026-11-19)

**Context.** D-H05 left the parser open (spike `roas`). Real-world specs are often slightly
invalid (missing required fields, 3.0 keywords in 3.1 documents, `$ref` siblings), and a strict
typed model rejects documents other tools accept. `$ref` resolution across files and URLs, and
the upconversion from 2.0 and 3.0, need control over the raw document either way.
**Decision.** `wbl-openapi` reads documents into `serde_json::Value` (YAML through
`yaml-rust2`, the maintained YAML 1.2 parser, converted to JSON values) and builds the
normalized model (3.2 as the superset) leniently: missing optional parts are empty, unknown
keys are ignored, problems become warnings attached to the import, not failures. Schemas stay
JSON Schema values, with references rewritten to the model's own schema table so cycles are
links. No `roas` spike.
**Consequences.** We own the per-version mapping and test it with fixtures. Validation of the
spec itself is out of scope: the import reports what it could not understand.

## D-H15 What an import generates when the file format cannot say it (2026-11-19)

**Context.** A request has its query string in the URL (no disabled query parameters), and a
text body only. OpenAPI operations have optional query parameters, multipart bodies and
per-operation servers; a collection can hold several imported specs.
**Decision.** Required query parameters go in the URL; optional ones go in a saved example
"All parameters", so they are one click away and the base request stays minimal. Optional
headers and cookies are present but disabled. Bodies of media types that are not text
(multipart, binary) are not generated: the import says so. Operation-level `servers` are not
used (the environment's `baseUrl` applies). Each import keeps its spec and manifest in
`openapi/<slug of the title>/` (a second import of the same title gets `-2`), so a collection
can hold several specs. Environments that already exist by name are left alone.
**Consequences.** Multipart bodies need body kinds the format does not have yet (Phase 8 at the
earliest). Re-import (Phase 7) finds its manifest by the spec's directory.

## D-H16 `wbl-openapi` uses `wbl-format` (2026-11-19)

**Context.** The architecture had `wbl-openapi` emit `wbl-core` types and never write files.
But what an import makes is collection files: stored requests (with saved examples, auth and
request variables), environments, folders, plus the spec and its manifest, and the order and
naming rules for those live in `wbl-format`.
**Decision.** `wbl-openapi` depends on `wbl-format`. Generation stays pure (`generate` returns
stored requests and environments); `install` writes them through `wbl-format`'s collection
operations (one batch per folder, `create_requests`, so a 3000-operation spec is not quadratic).
`wbl-format` still depends only on `wbl-core`, so there is no cycle.
**Consequences.** Re-import (Phase 7) reads and rewrites the same files through the same crate.

## D-H17 Chaining: runtime variables, RFC 9535 JSONPath, re-import from the kept spec (2026-11-19)

**Context.** FR-6 asks for captures, assertions and runs without scripts; FR-7.5 asks for a
re-import that keeps the user's edits, which needs what was generated last time.
**Decision.** Captured values are *runtime variables*: per collection, in memory, between the
request's own variables and the environment (example → request → runtime → `.local` →
environment → collection). A capture marked secret is masked like any secret and, when the
active environment declares a secret of that name, saved to the keychain. JSONPath is RFC 9535
(`serde_json_path`), regexes are the `regex` crate (no look-around, linear time). Response
validation uses `jsonschema` (2020-12, the model's schema table as `$defs`). Re-import
regenerates the *old* collection from the spec kept in `openapi/<name>/source.*`, so the three
versions (old generated, new generated, current file) are compared field by field; the manifest
hash says whether a file was touched at all.
**Consequences.** Runtime variables are lost on restart (by design: tokens expire); secrets that
must survive go to the keychain. A change in the generator between versions shows up as a
change on re-import.

## D-H18 Form, multipart and file bodies; file paths relative to the collection (2026-11-19)

**Context.** FR-2.2 asks for form-urlencoded, multipart (fields and files) and binary file
bodies. Request files live in git and are shared, so a path to a file must mean the same thing
on every machine.
**Decision.** `Body` gains `Form { fields }`, `Multipart { fields }` (a field with `file = true`
holds a path) and `File { path }`. In the file: `[body] kind = "form" | "multipart"` with
`[[body.fields]]`, or `kind = "file"` with `path`. A relative path is taken from the
collection's folder when sending (so files can be kept beside the requests in git); an absolute
one is used as it is. The engine reads the files when sending; a missing file fails the send
naming the path. Multipart gets its `Content-Type` (with the boundary) from the engine, so an
import does not set one. This replaces D-H15's "multipart bodies are not generated".
**Consequences.** Files are read whole into memory before sending (no streaming upload yet).

## D-H19 Interop: Postman and `.http` through one import shape; secrets never copied (2026-11-19)

**Context.** People arrive with Postman collections and environments, or `.http` files; some
leave with `.http` files. Postman exports hold credentials typed into auth fields and
"secret" variables; scripts have no Whimbrel equivalent.
**Decision.** A crate `wbl-interop` (depending on `wbl-core` and `wbl-format`, like
`wbl-openapi`, D-H16) reads Postman v2.0/v2.1 collections and environments and `.http` files into
one shape (folders, stored requests, collection variables, environments), and an installer
writes it. A credential typed into Postman auth becomes a `{{variable}}` and a secret name in an
"Imported" environment, never a value; secret variables become secret names. Saved responses
whose request differs only in query, headers or body become saved examples. Scripts and
response handlers are reported, not run. `.http` export writes each request with the auth it
inherits as a header (with its variables); examples, captures and assertions have no `.http`
form and are left out.
**Consequences.** Users set imported secrets once in the keychain. Postman's dynamic variables
other than `$guid`, `$randomUUID`, `$timestamp`, `$isoTimestamp` stay as written, with a warning.

## D-H20 Timing breakdown: a timed resolver and connector layer, not our own connector (2026-11-20)

**Context.** D-H10 left DNS, connect and TLS times for later, expecting them to need our own
`hyper-util` connector. reqwest 0.13 has two hooks that avoid that: `dns_resolver` (a public
`Resolve` trait) and `connector_layer` (a tower layer around its whole connector, TLS included).
Clients are shared and cached, so neither hook knows which send it serves.
**Decision.** `wbl-http` installs a resolver that times `getaddrinfo` (as reqwest's default does
it, on a blocking thread) and a generic layer that times each connection. Each send runs inside
a tokio task-local recorder; hyper connects inside the send's own future, so the hooks find it
there. `Timing` gains `dnsMs` (`null` for an IP address or a reused connection) and `connectMs`
(TCP and TLS together, `null` for a reused connection); waiting and download are derived from
`headersMs` and `totalMs`. Both new fields default to `null`, so history saved before still reads.
**Consequences.** TCP and TLS are not separate: reqwest does both inside the layer. A connect
that hyper finishes in the background after the send took a pooled connection records nothing,
which is right, since that send did not wait for it. Supersedes the "breakdown waits" part of
D-H10.

## D-H21 Several named OAuth 2 tokens per configuration (2026-11-20)

**Context.** Phase 5 kept one token per collection and OAuth 2 configuration, replaced by each
sign-in. Testing as different users, or keeping a token while trying another scope, meant
signing in again each time, and a token could not be told apart from another.
**Decision.** A configuration keeps a list of named tokens, one of them in use. In the keychain
slot `oauth`, the entry `<cacheKey>` holds an index (ids, names, when obtained, the id in use)
and each token has its own entry `<cacheKey>:<id>`, so no entry grows with the list (Windows
Credential Manager holds about 2.5 kB per entry). A sign-in adds a token, named by the user or
`Token N`, and uses it; a refresh replaces the token in use and keeps its name. Removing the
token in use leaves none in use rather than picking another. A single token stored by an
earlier version becomes the first of the list when read. Token values still never reach the
frontend (D-H12): it sees names, times, scope and whether a token can be refreshed.
**Consequences.** `oauth_forget` is replaced by `oauth_token_change` (rename, select, remove).
Tokens are listed per configuration, not across the collection, since the keychain cannot be
enumerated.

## D-H22 Headers inherited from folders and the collection (2026-11-20)

**Context.** Large collections repeat the same headers (tenant, client version, `Accept`) on
every request. FILE_FORMAT.md already reserved `_folder.toml` for "auth/headers/variables
inherited by children", but only auth was built.
**Decision.** `collection.toml` and `_folder.toml` take `[[headers]]` in the request's format.
A request sends the collection's headers first, then each folder's from the outside in, then
its own. A header at a deeper level replaces every inherited header of the same name, ignoring
case; a disabled one turns the inherited header off without sending anything. Replacing by
name (rather than the example overlay's in-place update) keeps a request's duplicate headers.
Inheritance applies before the example and variables, so inherited values use the request's
variables. A `_folder.toml` that cannot be read fails the send with its error instead of
dropping its headers unnoticed (unlike auth, which treats it as inheriting). `.http` export
writes each request with the headers it inherits. Saving refuses literal secret values, like
auth. The request's Headers tab lists what it inherits, struck through where replaced.
**Consequences.** Older versions keep the `[[headers]]` of these files on rewrite (unknown keys
are preserved) but do not send them. Folder variables (FR-4.4) are still to do.

## D-H23 An MCP server in the app binary, on a send pipeline shared with the app (2026-11-20)

**Context.** AI tools should manage collections and environments as Postman's MCP server lets
them (FR-10). The files can already be edited by hand, but only `wbl-format` writes them in
canonical form, and sending needs scopes, secrets and auth, which today live in `src-tauri`
(`resolve.rs`, `secrets.rs`, `auth_apply.rs`, the runner). Postman's server talks to its cloud
API; ours has none to talk to.
**Decision.** Two new crates. `wbl-engine` takes the send pipeline out of `src-tauri` without
Tauri types: scopes and resolution, the keychain wrapper and secret guard, auth context, checks,
the folder runner, and reading specs and Postman/`.http` files for an import; `src-tauri`
keeps its commands as thin callers. `wbl-mcp` is the server,
built on the official Rust SDK `rmcp` over stdio, with tools over `wbl-format`, `wbl-engine`,
`wbl-openapi` and `wbl-interop`. It ships inside the app binary: `whimbrel mcp [--collection
<dir>]…` starts the server instead of the window, so there is one signed binary, updated with
the app, and no sidecar. The server works on files directly; the running app sees its writes
through the watcher like any outside change (a dirty tab gets the conflict prompt). Rules:
- Only collections passed with `--collection` are reachable, by folder or name; paths go
  through `wbl-format`'s path resolution, so nothing escapes a collection (`not_reachable`,
  `invalid_path`).
- Secret values never leave the server (D-H04, D-H12). Variables are listed as names with
  `secret: true`; a tool may mark a variable secret but never set its value. Saving refuses literal secret values, as the app does.
  Sent requests are returned masked, and every known secret value (those the request used, the
  environment's, and what a secret capture just took) is masked in the response, the capture
  values and the assertion messages, as history masks them (`wbl-engine::deliver`).
- Sending with a protected environment is refused (`protected_environment`); the user sends
  with it from the app, where the confirmation lives.
- OAuth 2 uses the cached token and refreshes it; without one the send fails with
  `oauth_required`, as in the app (sign in from the app).
- Response bodies returned to the tool are capped (text, 256 kB, truncation reported).
- MCP sends are not recorded in history in this phase.
- Imports read the file path or URL the tool names, as the app's import dialog does; what they
  write stays inside the named collection.
**Consequences.** The dependency rule gains two exceptions: `wbl-engine` depends on `wbl-core`,
`wbl-format`, `wbl-http`, `wbl-auth`, `wbl-openapi`, `wbl-interop` and Roost; `wbl-mcp` on the `wbl-*` crates it serves;
`src-tauri` on both. Logging must never write to stdout in MCP mode, since stdout is
the protocol channel. Errors are tool results with `isError` and `{code, message, detail?}`,
so the model reads them. **Verified** with `rmcp` 3.11: MCP 2026-07-28 forbids server-to-client
requests during a call (elicitation becomes a multi-round-trip `InputRequiredResult`) and
deprecates roots (SEP-2577), so asking the user mid-call or discovering collections from the
client depends on the protocol version negotiated. Refusing protected environments and taking
collections from arguments works with every version and keeps a human confirmation where it
already is. **Verified**: the bundled macOS executable (`Contents/MacOS/whimbrel`) runs
headless from a terminal.


## D-H24 Release notes drafted from conventional commits, published from CHANGELOG.md (2026-11-20)

**Context.** Releases took the first `## [` section of `CHANGELOG.md` as their notes, which is
the empty `[Unreleased]` one, so v0.5.0 to v0.7.0 went out with no notes on GitHub or in the
update prompt. Writing each section by hand was also a manual step of every release.
**Decision.** `CHANGELOG.md` stays the one source of release notes, in Keep a Changelog form.
`scripts/release.sh X.Y.Z` writes the version's section: notes under `[Unreleased]` are used as
written, otherwise git-cliff (`cliff.toml`) drafts them from the `feat`, `perf` and `fix` commits
since the last tag, for review before the release commit. Roost's `release-app.yml` (v0.1.5)
publishes the section whose heading matches the tag (`scripts/release-notes.mjs`), on the release
and in `latest.json`, and fails before building when it is missing or empty.
**Consequences.** Commit subjects of `feat`, `perf` and `fix` commits are user-facing text. The
`packaging` test fails when the version in `Cargo.toml` has no changelog section. git-cliff is
needed only on the machine that prepares a release, not in CI.

## D-H25 The authorization code redirect can be the one registered with the server (2026-11-26)

**Context.** The authorization code flow always sent `http://127.0.0.1:<random>/callback`. RFC
8252 §7.3 asks servers to accept any port on a loopback redirect, but many compare the redirect
URI exactly with the registered one, so those providers could not be used. Postman lets the user
enter any callback URL and catches it in an embedded browser window; that needs a webview the MCP
server does not have, and providers such as Google refuse embedded browsers (RFC 8252 §8.12).
**Decision.** `OAuth2Config` gains `redirect_uri` (`[auth] redirect_uri` in files, written only
when set). Empty keeps the random port. Otherwise it must be plain `http://` on `localhost`,
`127.0.0.1` or `[::1]` with a port other than 0 and no fragment (`wbl_core::auth::loopback_redirect`);
Whimbrel listens there (127.0.0.1 for `localhost`, since browsers fall back to IPv4), answers only
its path, and sends the URI exactly as entered in both the authorization and token requests. A
URI that cannot be listened on is refused before the browser opens (`oauth_endpoint`); a port in
use is named (`oauth_redirect`). Postman imports keep a callback URL that qualifies (or is a
`{{variable}}`); others, such as `https://oauth.pstmn.io/v1/callback`, are dropped with a warning.
**Consequences.** The redirect URI is not part of the token cache key: it changes how the code
arrives, not the token. Non-loopback callbacks (an embedded window that intercepts the redirect)
remain possible later, as an opt-in beside the system browser.

## D-H26 Saving a secret's value asks instead of refusing; a picked example is what the editor shows (2026-12-03)

**Context.** The save guard matched any secret value of four or more characters as a substring,
including inside `{{name}}` references, so a request using a short or common secret value (a
user name, a tenant id that is also a plain variable) could not be saved at all. Separately,
saving an example put the base request back in the editor: the example's query and headers
seemed lost, and "Update example" then measured new edits against the base and dropped the
example's other overrides.
**Decision.** The guard blanks `{{…}}` references before matching. In the app, a refusal
(`contains_secret`) becomes a question naming the secret; "Save anyway" resends with
`allowSecrets`, which skips the guard for that one write. The MCP server keeps refusing (no one
to ask). For examples, a picked example is laid over the request and shown in the editor
(`Tab.example`: the base and the example as applied); edits go into the example, the dirty mark
compares against it, and saving the tab writes the base request with the example's overlay
recomputed (`exampleOverlay(base, shown)`), keeping its variables and order. Sending a picked
example passes only its variables, since the editor already holds its inputs. Leaving an edited
example asks first. "Apply to editor" is gone: picking does that.
**Consequences.** A secret value can reach a committed file when the user says so; the dialog
says it is written in plain text. Unsaved tabs remember the base request, not an example's
unsaved edits.

## D-H27 HTML bodies are rendered in a sandboxed frame from their own scheme (2026-12-04)

**Context.** An HTML response, such as the page Laravel's `dd()` returns, was only shown as
source. Rendering it needs its inline scripts (a `dd()` dump expands and collapses with them),
but the app's CSP allows scripts only from `'self'`, and a `srcdoc`, `blob:` or `data:` frame
inherits that policy. Loosening the app's own policy would let any response run in it.
**Decision.** A "Preview" body view, first for `text/html` and `application/xhtml+xml`. It is an
iframe with `sandbox="allow-scripts"` (no `allow-same-origin`, so its origin is opaque) loaded from
`wbl-preview://localhost/frame` (`http://wbl-preview.localhost/frame` on Windows), a custom scheme
registered in `src-tauri/src/preview.rs`. That page carries its own CSP: inline scripts, styles
and `data:` resources, nothing from the network, no form posts. When it loads, the app posts it
the body and it writes it into itself; the body never passes through Rust. The app's CSP gains
only `frame-src` for that scheme, which also keeps a link clicked in the frame from navigating
it to a site. Tauri treats an app-registered scheme as local, but its IPC also needs the
per-run invoke key, which only the main frame is given, and a sandboxed frame cannot read the
parent's globals.
**Consequences.** Pages render without their external stylesheets, scripts, fonts and images:
the webview still sends no requests of its own. A truncated body renders its start.
**Verify** in the built app on each platform: WKWebView, WebView2 and WebKitGTK apply the CSP
header from the custom scheme, and deliver the posted message to the opaque-origin frame.

## D-H28 Secrets are kept in one keychain item (2026-12-04)

**Context.** D-H04 kept one keychain item per secret, and the OAuth token cache adds an index and
one item per token. macOS asks for access per item, so opening an environment or sending with
OAuth asked four or more times in a row, and again after every dev rebuild.
**Decision.** `wbl_engine::secrets::Vault` keeps every value in one item (service `whimbrel`,
account `vault`), a JSON object from the D-H04 account (`collection:environment:name`) to the
value. The keys and what the backend does with values do not change. An item from an older
version is moved into the vault, and deleted, the first time its secret is read. The app reads
the vault once per run and answers from memory; the MCP server reads it on every use, since the
app may save a secret or sign in while it runs. Every write starts from the item as stored, so
neither process drops the other's changes.
**Consequences.** macOS asks once per run (never, after "Always Allow"). The app sees a value the
MCP server saved (a secret capture, a refreshed token) when the app writes a secret, or after a
restart. An unreadable vault is reported, not overwritten.

## D-H29 A registered redirect URI can use a host name that points at this computer (2026-12-04)

**Context.** D-H25 accepted only `localhost`, `127.0.0.1` and `[::1]` as the redirect's host, but
some providers are registered with a development name such as `http://myapp.test:3000/callback`,
mapped to 127.0.0.1 in `/etc/hosts`.
**Decision.** `loopback_redirect` accepts any host name (`RedirectHost::Name`); `wbl-auth`
resolves it before the browser opens and listens on its loopback address, IPv4 first. A name
that does not resolve, or resolves only to other computers, is refused (`oauth_endpoint`) with
the address it points at. The URI is still sent exactly as entered.
**Consequences.** Still `http://` only: an `https://` callback, or a name on another computer,
needs the embedded window D-H25 left for later. Postman imports keep a callback URL with any
`http://` host; whether it points here is checked at sign-in.

## D-H30 Secrets and OAuth tokens are copied by the backend (2026-12-04)

**Context.** Users want to copy an OAuth 2 token (to paste it into another tool) and a
variable's value from its hover card. D-H12 and D-H21 keep secret values and tokens out of the
webview, and `navigator.clipboard` would need the value there first.
**Decision.** `oauth_token_copy` (any kept token, by id) and `secret_copy` (an environment's
secret) read the value in Rust and write it to the system clipboard with
`tauri-plugin-clipboard-manager`, used only from Rust, so the webview is given no clipboard
permission. Plain variable values, which the frontend already has, are copied with
`navigator.clipboard`. A variable's hover card stays open while the pointer moves onto it, and
offers "Copy value" and a button that opens where the variable is edited (the environment
editor on the active environment or the collection variables, or the request's Variables tab).
The environment editor offers "Copy" beside each secret that has a value, through `secret_copy`.
Duplicating an environment copies its variables, secret names and the user's overrides; secret
values stay with the original and are set again.
**Consequences.** A copied secret is on the system clipboard, where other apps can read it:
that is what the user asked for. The MCP server has no copy command.

## D-H31 Roost v0.2.0: shared open tabs list, Vim keys, grid features as given (2026-12-17)

**Context.** Roost v0.2.0 (Dunlin phase 11) moves Whimbrel's open tabs list into `@roost/ui`,
adds Vim mode to `@roost/editor` and gives `@roost/grid` find, a transposed view, a column
layout, a column picker and a selection summary. Dunlin tasks 11.12 and 11.29 are the Whimbrel
side. Whimbrel uses neither `onSelectionChange` nor `toTsv`, so the grid's breaking changes need
nothing here.
**Decision.**
- `features/tabs/OpenTabsList.tsx` is gone; the tab strip renders Roost's `OpenTabsList` with
  rows from `openTabRows`: the method as marker, the file (or "Not saved") as detail, the URL
  as a search keyword. Whimbrel had no shortcut for the list, so it gains ⌘E and the palette
  command "Find an open tab", as in Dunlin; the open state is a small store all three share.
- Setting `editorKeymap` (`"standard"` | `"vim"`, standard by default) with an "Editor keys"
  select. Stored settings are now checked field by field when read; a value that is missing or
  not understood takes its default. The body editor is the only `CodeEditor` (the others are
  `ReadOnlyCode`, which has no keymap) and passes the setting on. `:w` saves like ⌘S. Escape
  belongs to the editor, which costs nothing here: Whimbrel binds no window-level Escape, and
  cancel is ⌘.
- Grid: the JSON table takes what v0.2.0 gives without new props (⌘F find, "Show this row as a
  list", hide, move and freeze from the header and cell menus). The column picker and the
  selection summary need app state and a place in the response toolbar, so they wait.
**Consequences.** On macOS Vim binds no ⌘ key, so every app shortcut works in every Vim mode.
On Windows and Linux, where Mod is Ctrl, Vim's own Ctrl keys win while the editor has focus:
Ctrl+E, Ctrl+P, Ctrl+W, Ctrl+D, Ctrl+U and the like do Vim's thing there, not the app's (other
app shortcuts such as Ctrl+S and Ctrl+Enter still work). Fixing that is a Roost change (let
apps reserve keys ahead of Vim).

## D-H32 Environments carry a colour; the picker is a list, not a select (2026-12-18)

**Context.** A native `<select>` showed environments as plain text with a 🔒 suffix, so
production looked like every other environment, and the only cue beside the URL was a rose
chip for protected ones. People want to see at a glance that they are about to hit production
or another environment that needs care.
**Decision.**
- An environment file may carry `color`, one of `red`, `amber`, `green`, `blue`, `purple`,
  `gray` (`EnvironmentColor`); absent means none. Any other value makes the file unreadable,
  like other invalid fields. The colour is team data, so it lives in the committed file, not in
  `.local/`. The list (`EnvironmentEntry`) includes it.
- The colour an environment shows is its own; without one, a protected environment shows red.
- The sidebar picker is a button showing the active environment's swatch, name and lock, in a
  tinted outline of its colour; it opens a listbox (arrows, Home/End, Enter, Escape). The chip
  beside the URL uses the same colour and opens that list; a coloured environment also draws a
  band across the top of the request. The editor offers the colours as radio swatches.
- Only Tailwind scales the light theme mirrors are used (rose, amber, emerald, sky, violet,
  zinc), at shade 500, which reads on both themes.
- MCP tools do not set a colour; `create_environment` makes one without, and other edits keep it.
**Consequences.** An older Whimbrel reads fields by name, so it skips `color`, and it edits the
file in place, so saving there keeps the colour. Colour is a cue, not a guard: protection (FR-4.6) still decides
whether sending asks first.
