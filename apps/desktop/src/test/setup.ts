import "@testing-library/jest-dom/vitest";

import { useCollapsed } from "../features/collections/collapsedStore";
import { useEnvironmentEditor } from "../features/environments/environmentEditorStore";

// jsdom does not lay out, so it has no scrollIntoView; the tab strip calls it.
Element.prototype.scrollIntoView = () => undefined;

// App-wide dialogs live in stores that outlast a test's render.
afterEach(() => {
  useEnvironmentEditor.setState({ target: null });
  useCollapsed.setState({ collapsed: [] });
});
