import { useToasts } from "@roost/ui";
import { clearMocks } from "@tauri-apps/api/mocks";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { App } from "../../App";
import { installMockBackend } from "../../test/mockBackend";
import { useCollections } from "../collections/collectionsStore";
import { DEFAULT_SETTINGS, useSettings } from "../settings/settingsStore";
import { useOpenTabsList } from "../tabs/openTabsListStore";
import { useTabs } from "../tabs/tabsStore";

// App shortcuts read the platform on every key, so ⌘ is Mod here as on a Mac.
const realPlatform = navigator.platform;

beforeEach(() => {
  Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
  useToasts.setState({ toasts: [] });
  localStorage.clear();
  installMockBackend();
  useTabs.setState({ tabs: [], activeId: null });
  useCollections.setState({ views: {} });
  useOpenTabsList.setState({ open: false });
  useSettings.setState({ ...DEFAULT_SETTINGS, editorKeymap: "vim" });
});

afterEach(async () => {
  Object.defineProperty(navigator, "platform", { value: realPlatform, configurable: true });
  useSettings.setState(DEFAULT_SETTINGS);
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  clearMocks();
});

const key = (init: KeyboardEventInit & { keyCode?: number }) => {
  act(() => {
    fireEvent.keyDown(screen.getByLabelText("Request body"), init);
  });
};

/** A new request to localhost with a text body, in an editor that has loaded Vim. */
async function vimBody() {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "New request" }));
  await userEvent.type(screen.getByRole("textbox", { name: "URL" }), "http://localhost/echo");
  await userEvent.click(screen.getByRole("tab", { name: "Body" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Body type" }), "text");
  await screen.findByText("--NORMAL--");
}

it("the body editor uses Vim keys when the setting asks for them", async () => {
  await vimBody();

  key({ key: "i", code: "KeyI" });
  await screen.findByText("--INSERT--");
});

it("Escape in the editor goes back to normal mode and does nothing else", async () => {
  await vimBody();
  key({ key: "i", code: "KeyI" });
  await screen.findByText("--INSERT--");
  useOpenTabsList.setState({ open: true });

  key({ key: "Escape", code: "Escape" });

  await screen.findByText("--NORMAL--");
  expect(useTabs.getState().tabs).toHaveLength(1);
  expect(screen.getByRole("dialog", { name: "Open tabs" })).toBeInTheDocument();
});

it("⌘ shortcuts still work from the editor in normal and insert mode", async () => {
  await vimBody();

  key({ key: "Enter", code: "Enter", metaKey: true });
  expect(await screen.findByText("200 OK")).toBeInTheDocument();

  key({ key: "i", code: "KeyI" });
  await screen.findByText("--INSERT--");
  key({ key: "e", code: "KeyE", metaKey: true });
  expect(screen.getByRole("dialog", { name: "Open tabs" })).toBeInTheDocument();
  key({ key: "s", code: "KeyS", metaKey: true });
  expect(
    await screen.findByText("Open or create a collection to save this request in."),
  ).toBeInTheDocument();
});

it(":w saves the request, as ⌘S does", async () => {
  await vimBody();

  key({ key: ":", code: "Semicolon", shiftKey: true });
  const prompt = await waitFor(() => {
    // Vim's ex prompt has no accessible name.
    const input = document.querySelector<HTMLInputElement>(".cm-vim-panel input");
    if (!input) throw new Error("no ex prompt");
    return input;
  });
  fireEvent.change(prompt, { target: { value: "w" } });
  act(() => {
    // The library's ex prompt reads the legacy keyCode.
    fireEvent.keyDown(prompt, { key: "Enter", code: "Enter", keyCode: 13 });
  });

  expect(
    await screen.findByText("Open or create a collection to save this request in."),
  ).toBeInTheDocument();
});

it("the standard keys have no mode line", async () => {
  useSettings.setState({ editorKeymap: "standard" });
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "New request" }));
  await userEvent.click(screen.getByRole("tab", { name: "Body" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Body type" }), "text");
  await screen.findByLabelText("Request body");

  expect(screen.queryByText("--NORMAL--")).toBeNull();
});
