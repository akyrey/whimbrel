import "@testing-library/jest-dom/vitest";

import { useCollapsed } from "../features/collections/collapsedStore";
import { useEnvironmentEditor } from "../features/environments/environmentEditorStore";

// jsdom does not lay out, so it has no scrollIntoView; the tab strip calls it.
Element.prototype.scrollIntoView = () => undefined;
// Nor does it measure text: CodeMirror (Vim's cursor most of all) asks a Range for its rects.
const emptyRect = (): DOMRect => new DOMRect(0, 0, 0, 0);
Range.prototype.getClientRects = () => Object.assign([], { item: () => null });
Range.prototype.getBoundingClientRect = emptyRect;

// App-wide dialogs live in stores that outlast a test's render.
afterEach(() => {
  useEnvironmentEditor.setState({ target: null });
  useCollapsed.setState({ collapsed: [] });
});
