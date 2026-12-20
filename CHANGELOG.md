# Changelog

All notable changes to Whimbrel. The format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

## [0.15.0] - 2026-12-20

### Added

- "Copy" beside a secret in the environments dialog puts its value from the keychain on the clipboard; the value never reaches the window

## [0.14.0] - 2026-12-18

### Added

- Give an environment a colour in the environments dialog. It shows in the environment list, on the chip beside the URL and as a band above the request; protected environments without a colour show in red
- "Sort by name" in a collection's or folder's menu puts its folders (an imported spec's tags, say) and then its requests in A to Z order; only files whose place changes are rewritten

### Changed

- The environment picker in the sidebar is a list showing each environment's colour and lock, used with the mouse or the keyboard
- The settings and environment buttons use a larger gear icon

## [0.13.0] - 2026-12-17

### Added

- Vim keys in the body editor, off by default: Settings → Editor keys. A mode line shows the mode, `:w` saves, and ⌘ shortcuts keep working
- ⌘E and the palette command "Find an open tab" open the list of open tabs
- The JSON table finds text with ⌘F, shows a row as a list of names and values, and hides, moves and freezes columns from its menus

### Changed

- The list of open tabs is the one shared with Dunlin (Roost v0.2.0); search also matches a tab's URL
- Settings that cannot be read back fall back one by one to their defaults instead of being taken as they are

## [0.12.0] - 2026-12-04

### Added

- Duplicate an environment from the environments dialog: the copy keeps the variables, secret names and your overrides; secret values are set again
- Copy an OAuth 2 token from the tokens dialog
- A variable's hover card stays open when the pointer moves onto it, with buttons to copy its value (secrets included) and to open where it is edited; a focused variable in the used row does the same with C and E
- Collapse and expand each open collection by clicking its name; collapsed ones stay collapsed after a restart and open while filtering

### Fixed

- The Auth tab shows the OAuth 2 tokens of the environment just picked instead of the previous one's

## [0.11.0] - 2026-12-04

### Added

- Settings can turn off the update check at startup
- An OAuth 2 redirect URI can use a host name that points at this computer, such as `http://myapp.test:3000/callback` with `myapp.test` in `/etc/hosts`

### Fixed

- Escape closes every dialog, settings included
- macOS asks for keychain access once per launch instead of once per secret: all secrets now share one keychain item, and existing ones move into it the first time they are read

## [0.10.0] - 2026-12-04

### Added

- A Preview view renders HTML response bodies, such as a Laravel `dd()` dump, in a sandboxed frame that loads nothing from the network

## [0.9.0] - 2026-12-03

### Added

- Tabs: close one with the middle mouse button. Each tab shows its method, tabs shrink before
  the strip scrolls, the mouse wheel scrolls it, and the active tab stays in view. The button
  with the tab count lists every open tab to search, switch to or close.
- OAuth 2 tokens show whether they still work: a coloured badge reads "Expires in 1 h 30 min",
  turns amber in the last 5 minutes and red once expired ("renewed on send" when the token
  refreshes itself). The exact time is in the tooltip.

### Changed

- Picking an example shows its values in the editor, where you edit them; "Update example" saves
  the edits into it. "Apply to editor" is gone, since picking does that.
- Saving a request that holds a secret's value now asks, naming the secret, and "Save anyway"
  writes it. Text inside `{{variable}}` references no longer counts as a secret's value.
- The environments dialog opens on the environment in use.

### Fixed

- Saving an example no longer resets the editor to the request's own params, and updating an
  example no longer drops its other changes.

## [0.8.0] - 2026-11-26

### Added

- OAuth 2 authorization code: a "Redirect URI" field for providers that only accept the URI
  registered with them. Enter a loopback address such as `http://localhost:8080/callback` and
  Whimbrel listens on that port and path; leave it empty to keep using a random port on
  127.0.0.1. Postman imports keep a callback URL of this kind.

## [0.7.0] - 2026-11-20

### Added

- AI tools (Claude Desktop, Claude Code, Cursor and other MCP clients) can work with collections
  through `whimbrel mcp --collection <folder>`: read the tree, requests and environments; create,
  change, move and delete requests and folders; manage environments and variables; import
  OpenAPI, Postman, .http and cURL; send requests and run folders. Secret values are never shown
  or set, protected environments are refused, and sends are not recorded in history. Setup is in
  the README under "Use with AI tools (MCP)".

## [0.6.1] - 2026-11-20

### Fixed

- Open tabs see environment changes as soon as they are saved (variables, secrets and collection
  variables); they no longer need to be closed and reopened.

## [0.6.0] - 2026-11-20

### Added

- Collections and folders can set headers that every request under them sends ("Headers…" in
  their menus). A deeper header replaces inherited ones of the same name; the request's Headers
  tab lists what it inherits, struck through where replaced.
- An OAuth 2 configuration keeps several named tokens; "Manage tokens" switches the one in use,
  renames and deletes them. A single token from an earlier version becomes the first of the list.
- The spec validation result can be hidden.

### Changed

- Opening, creating and importing (cURL, OpenAPI, Postman or .http) moved into a + menu beside the
  request filter. "Open…" and "New collection…" stay visible while no collection is open.
- The Environments editor opens as a wide dialog.

### Fixed

- The request bar stays usable in a narrow pane: it has two rows, and "Copy cURL" moved into a
  cURL menu.

## [0.5.0] - 2026-11-20

### Added

- Hovering a `{{variable}}` in the URL, a header or a query value shows its value (secrets
  masked) and where it comes from; variables are highlighted there, red when undefined. The row
  of variables under the URL shows the same tooltip, which also covers the body.

## [0.4.2] - 2026-11-20

### Fixed

- "Get token" names an empty or invalid token, authorization or device URL (for example one
  without http:// or https://) instead of failing with "builder error", and the browser opens only
  once both the authorization and token URLs are valid.
- When the authorization server cannot be reached, the error says why.

## [0.4.1] - 2026-11-20

### Fixed

- Folders have "Auth…" in their menu, so requests inside can inherit a folder's auth.
- A request set to inherit its auth lists the folders and the collection it inherits from, each
  opening that auth to edit.

## [0.4.0] - 2026-11-20

### Added

- Drag and drop in the collection tree: reorder requests and folders, move them into other
  folders or to the top of the collection; open tabs follow the moved files.
- Folders can move into other folders (with everything in them).

## [0.3.0] - 2026-11-20

### Added

- A Timing tab with a waterfall: DNS, connect (TCP and TLS), waiting and download; a reused
  connection is named as such.
- A Compare tab: the response against the one before it in the same tab (status, header changes,
  a line diff of the pretty bodies).

### Changed

- Switching to a response without the open view (cookies, events, compare) shows its body.

## [0.2.0] - 2026-11-20

### Added

- A filter above the collection tree (name, method or file path).
- A JSONPath filter over JSON responses, with the same RFC 9535 engine as captures.
- "Copy body" and a wrap toggle in the response view.
- The active environment shown beside the URL; protected ones in rose with a lock.
- Shortcuts and palette commands: next/previous tab, duplicate the request, filter the
  requests, beautify the body, put the response beside or below.
- Ways to start (new request, open a collection, imports) when no tab is open.

### Fixed

- Error text and PATCH colours keep their contrast in the light theme.

## [0.1.1] - 2026-11-20

### Added

- Requests as TOML files in git: collections, folders, saved examples, request variables.
- Environments with secrets in the OS keychain; `.local` overrides; protected environments.
- Responses: pretty, raw, table, hex and image views; streams (SSE, JSON Lines); large bodies.
- Auth: basic, bearer, API key, OAuth 2 (client credentials, authorization code with PKCE,
  device code), per-collection TLS.
- OpenAPI 2.0 to 3.2 import, a spec browser, re-import with a three-way merge, response
  validation.
- Captures, assertions, runtime variables and a folder runner.
- Form, multipart and file bodies; a query table; variable completion.
- Postman v2.1 and `.http` import, `.http` export.
- Settings, palette commands for every action, tabs restored with unsaved edits.
- Signed in-app updates from GitHub releases.
- The request's parts (params, auth, headers, body, variables, checks, settings) as tabs; the
  request/response split and the sidebar can be resized, and the sizes are remembered.
- The response can sit beside the request instead of below it (a button by the request's tabs,
  Settings, or the palette); each placement keeps its own size.
- Beautify for JSON bodies; `{{variables}}` used as bare values are kept.
