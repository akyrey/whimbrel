//! The frame an HTML response body is rendered in (D-H27), served from the `wbl-preview`
//! scheme. A frame created from `srcdoc` or a `blob:` URL would inherit the app's policy and
//! could not run a page's inline scripts, such as the ones that expand a Laravel `dd()` dump.
//! This frame has its own policy: inline scripts, styles and `data:` resources, nothing from
//! the network. The webview sandboxes it without `allow-same-origin`, so its origin is opaque.
//!
//! The frame is always the same small page; the app posts it the body, which it writes into
//! itself. No body passes through Rust, so nothing is kept or logged here.

use std::borrow::Cow;

use tauri::http::{Response, StatusCode, header};

/// Must match `PREVIEW_SCHEME` in src/ipc/preview.ts and `frame-src` in tauri.conf.json.
pub const PREVIEW_SCHEME: &str = "wbl-preview";

/// What a previewed page may load: only what it carries inline.
pub const PREVIEW_CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; \
     style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; \
     form-action 'none'; base-uri 'none'";

/// Waits for one message from the window that framed it and writes that HTML into itself.
/// `document.open` keeps the document, so the policy above still applies to what is written.
const FRAME_HTML: &str = r#"<!doctype html>
<meta charset="utf-8">
<script>
addEventListener("message", function receive(event) {
  if (event.source !== parent || typeof event.data !== "string") return;
  removeEventListener("message", receive);
  document.open();
  document.write(event.data);
  document.close();
});
</script>
"#;

/// The frame page, whatever was asked for.
pub fn frame_response() -> Response<Cow<'static, [u8]>> {
    let response = Response::builder()
        .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
        .header(header::CONTENT_SECURITY_POLICY, PREVIEW_CSP)
        .header(header::CACHE_CONTROL, "no-store")
        .body(Cow::Borrowed(FRAME_HTML.as_bytes()));
    response.unwrap_or_else(|_| {
        // Only reachable if a constant header above is invalid; answer rather than panic.
        let mut fallback = Response::new(Cow::Borrowed(&b""[..]));
        *fallback.status_mut() = StatusCode::INTERNAL_SERVER_ERROR;
        fallback
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_the_frame_as_html_under_a_policy_without_network_access() {
        let response = frame_response();

        assert_eq!(response.status(), StatusCode::OK);
        let headers = response.headers();
        assert_eq!(headers[header::CONTENT_TYPE], "text/html; charset=utf-8");
        let csp = headers[header::CONTENT_SECURITY_POLICY].to_str().unwrap();
        assert!(csp.starts_with("default-src 'none'"));
        assert!(csp.contains("script-src 'unsafe-inline'"));
        assert!(
            !csp.contains("http"),
            "the frame must not load from the network: {csp}"
        );
    }

    #[test]
    fn the_frame_only_accepts_html_from_the_window_that_framed_it() {
        let body = String::from_utf8(frame_response().into_body().into_owned()).unwrap();

        assert!(body.contains("event.source !== parent"));
        assert!(body.contains("document.write(event.data)"));
    }
}
