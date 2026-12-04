import { convertFileSrc } from "@tauri-apps/api/core";

/** The custom scheme that serves the frame HTML bodies are rendered in (D-H27). Must match
 * `PREVIEW_SCHEME` in src-tauri/src/preview.rs and `frame-src` in tauri.conf.json. */
const PREVIEW_SCHEME = "wbl-preview";

/** The URL of the empty preview frame, `wbl-preview://localhost/frame` (on Windows
 * `http://wbl-preview.localhost/frame`). */
export function previewFrameUrl(): string {
  return convertFileSrc("frame", PREVIEW_SCHEME);
}
