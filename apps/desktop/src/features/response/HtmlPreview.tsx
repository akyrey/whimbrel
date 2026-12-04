import { useCallback, useRef } from "react";

import { previewFrameUrl } from "../../ipc";

/**
 * An HTML body rendered in a sandboxed frame (D-H27). The frame comes from its own scheme, whose
 * policy runs inline scripts (a `dd()` dump expands and collapses) but loads nothing from the
 * network; without `allow-same-origin` it cannot reach the app. Once it loads, it is sent the
 * HTML, which it writes into itself.
 */
export function HtmlPreview({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const deliver = useCallback(() => {
    // The frame's origin is opaque, so "*" is the only target that reaches it.
    frame.current?.contentWindow?.postMessage(html, "*");
  }, [html]);

  return (
    <iframe
      // A new frame per body: the old page's scripts and state do not carry over.
      key={html}
      ref={frame}
      title="The response body, rendered"
      src={previewFrameUrl()}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      className="h-[60vh] w-full rounded border border-zinc-800 bg-white"
      onLoad={deliver}
    />
  );
}
