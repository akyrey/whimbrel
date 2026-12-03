import "@testing-library/jest-dom/vitest";

// jsdom does not lay out, so it has no scrollIntoView; the tab strip calls it.
Element.prototype.scrollIntoView = () => undefined;
