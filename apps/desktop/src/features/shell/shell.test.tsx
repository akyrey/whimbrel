import { useToasts } from "@roost/ui";
import { clearMocks } from "@tauri-apps/api/mocks";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { App } from "../../App";
import { installMockBackend } from "../../test/mockBackend";
import { useCollections } from "../collections/collectionsStore";
import { useEnvironments } from "../environments/environmentsStore";
import { useLayout } from "../layout/layoutStore";
import { useRunner } from "../runner/runnerStore";
import { DEFAULT_SETTINGS, useSettings } from "../settings/settingsStore";
import { sendArgs, useTabs } from "../tabs/tabsStore";
import { useUpdates } from "../updates/updateStore";
import { useDialogs } from "./dialogsStore";

const realCheck = useUpdates.getState().check;

beforeEach(() => {
  useUpdates.setState({ check: realCheck, status: { kind: "idle" } });
  useToasts.setState({ toasts: [] });
  localStorage.clear();
  installMockBackend();
  useTabs.setState({ tabs: [], activeId: null });
  useCollections.setState({ views: {} });
  useEnvironments.setState({ entries: {}, active: {} });
  useRunner.setState({ target: null });
  useDialogs.setState({ open: null });
  useSettings.setState(DEFAULT_SETTINGS);
});

afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  clearMocks();
});

async function command(text: string) {
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  const palette = screen.getByRole("dialog", { name: "Command palette" });
  await userEvent.type(within(palette).getByRole("combobox"), `${text}{Enter}`);
}

it("settings change the theme, the editor font and keys, and the default timeout", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  await userEvent.selectOptions(within(dialog).getByRole("combobox", { name: "Theme" }), "light");
  await userEvent.selectOptions(
    within(dialog).getByRole("combobox", { name: "Editor font size" }),
    "16",
  );
  await userEvent.selectOptions(
    within(dialog).getByRole("combobox", { name: "Editor keys" }),
    "vim",
  );
  await userEvent.type(
    within(dialog).getByRole("spinbutton", { name: "Default timeout in milliseconds" }),
    "5000",
  );
  await userEvent.selectOptions(
    within(dialog).getByRole("combobox", { name: "Response placement" }),
    "beside",
  );
  expect(useLayout.getState().split).toBe("beside");
  await command("response below");
  expect(useLayout.getState().split).toBe("below");
  await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));

  expect(useSettings.getState()).toMatchObject({
    theme: "light",
    fontSize: 16,
    timeoutMs: 5000,
    editorKeymap: "vim",
  });
  expect(JSON.parse(localStorage.getItem("whimbrel.settings") ?? "{}")).toMatchObject({
    fontSize: 16,
    editorKeymap: "vim",
  });
  useTabs.getState().newScratch();
  const tab = useTabs.getState().tabs[0];
  expect(tab && sendArgs(tab).settings?.timeoutMs).toBe(5000);
});

it("Escape closes the settings dialog", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();

  await userEvent.keyboard("{Escape}");

  expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument();
});

it("settings check for updates on demand and can skip the check at startup", async () => {
  const check = vi.fn(() => Promise.resolve());
  useUpdates.setState({ check });
  render(<App />);
  expect(check).toHaveBeenCalledWith("startup");
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  const dialog = screen.getByRole("dialog", { name: "Settings" });

  await userEvent.click(within(dialog).getByRole("button", { name: "Check for updates" }));
  const onBoot = within(dialog).getByRole("checkbox", { name: "Check for updates on startup" });
  expect(onBoot).toBeChecked();
  await userEvent.click(onBoot);

  expect(check).toHaveBeenCalledWith("manual");
  expect(useSettings.getState().checkUpdatesOnBoot).toBe(false);
  expect(JSON.parse(localStorage.getItem("whimbrel.settings") ?? "{}")).toMatchObject({
    checkUpdatesOnBoot: false,
  });
  cleanup();
  check.mockClear();
  render(<App />);
  await screen.findByRole("button", { name: "Settings" });
  expect(check).not.toHaveBeenCalled();
});

it("the palette opens dialogs, runs collections and switches environments", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Open…" }));
  await screen.findByRole("region", { name: "Demo API" });

  await command("import an openapi");
  expect(screen.getByRole("dialog", { name: "Import OpenAPI" })).toBeInTheDocument();
  useDialogs.getState().close();
  await command("from postman");
  expect(screen.getByRole("dialog", { name: "Import from Postman or .http" })).toBeInTheDocument();
  useDialogs.getState().close();
  await command("a curl command");
  expect(screen.getByRole("dialog", { name: "Import cURL" })).toBeInTheDocument();
  useDialogs.getState().close();

  await command("use the dark theme");
  expect(useSettings.getState().theme).toBe("dark");
  await command("use production in demo");
  expect(useEnvironments.getState().active["/demo"]).toBe("production");
  await command("run demo api");
  expect(screen.getByRole("dialog", { name: "Run Demo API" })).toBeInTheDocument();
});

it("offers ways to start when no tab is open", async () => {
  render(<App />);
  const start = screen.getByRole("region", { name: "Get started" });
  expect(within(start).getByRole("button", { name: "New request" })).toHaveTextContent(/T$/);
  for (const name of [
    "Open a collection…",
    "Import an OpenAPI document…",
    "Import from Postman or .http…",
  ]) {
    expect(within(start).getByRole("button", { name })).toBeInTheDocument();
  }

  await userEvent.click(within(start).getByRole("button", { name: "Import a cURL command…" }));
  expect(useDialogs.getState().open).toBe("curl");

  await userEvent.click(within(start).getByRole("button", { name: "Open a collection…" }));
  expect(await screen.findByRole("region", { name: "Demo API" })).toBeInTheDocument();
});
