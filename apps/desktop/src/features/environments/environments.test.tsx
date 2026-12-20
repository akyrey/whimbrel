import { clearMocks } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { App } from "../../App";
import { installMockBackend } from "../../test/mockBackend";
import { backendCopied } from "../../test/mockClipboard";
import { useCollections } from "../collections/collectionsStore";
import { useTabs } from "../tabs/tabsStore";
import { useEnvironments } from "./environmentsStore";

beforeEach(() => {
  localStorage.clear();
  installMockBackend();
  useTabs.setState({ tabs: [], activeId: null });
  useCollections.setState({ views: {} });
  useEnvironments.setState({ entries: {}, active: {} });
});

afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  clearMocks();
});

async function openPing() {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Open…" }));
  const tree = await screen.findByRole("region", { name: "Demo API" });
  await userEvent.click(within(tree).getByRole("button", { name: /Ping/ }));
  await screen.findByRole("textbox", { name: "URL" });
  return tree;
}

async function setUrl(url: string) {
  const input = screen.getByRole("textbox", { name: "URL" });
  await userEvent.clear(input);
  await userEvent.type(input, url.replaceAll("{", "{{"));
}

const picker = () => screen.findByRole("button", { name: /^Environment \(/ });

async function pickEnvironment(name: string) {
  await userEvent.click(await picker());
  const list = screen.getByRole("listbox", { name: "Environments" });
  await userEvent.click(await within(list).findByRole("option", { name: new RegExp(name) }));
}

async function preview() {
  await userEvent.click(screen.getByRole("button", { name: "Preview" }));
  const dialog = await screen.findByRole("dialog", { name: "Resolved request" });
  return dialog;
}

const closeDialog = () => userEvent.click(screen.getByRole("button", { name: "Close" }));

describe("variables and environments", () => {
  it("resolves from the active environment, and names what is not defined", async () => {
    await openPing();
    await setUrl("{{base}}/echo");

    expect(await within(await preview()).findByRole("alert")).toHaveTextContent(
      "Not defined: base",
    );
    await closeDialog();
    await pickEnvironment("Local");
    expect(await within(await preview()).findByLabelText("Request as sent")).toHaveTextContent(
      "GET http://localhost/echo",
    );
    await closeDialog();
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("200 OK")).toBeInTheDocument();
  });

  it("makes a saved environment variable known to open tabs at once", async () => {
    await openPing();
    await pickEnvironment("Local");
    await setUrl("{{base}}/{{fresh}}");
    const used = screen.getByRole("list", { name: "Variables used" });
    expect(await within(used).findByLabelText("fresh is not defined")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });
    await userEvent.click(within(editor).getByRole("button", { name: /Local/ }));
    await userEvent.click(
      (await within(editor).findAllByRole("button", { name: "Add" }))[0] as HTMLElement,
    );
    const names = within(editor).getAllByRole("textbox", { name: /^Variables \d+ name$/ });
    const values = within(editor).getAllByRole("textbox", { name: /^Variables \d+ value$/ });
    await userEvent.type(names.at(-1) as HTMLElement, "fresh");
    await userEvent.type(values.at(-1) as HTMLElement, "new");
    await userEvent.click(within(editor).getByRole("button", { name: "Save" }));
    expect((await screen.findAllByText("Saved")).length).toBeGreaterThan(0);

    expect(
      await within(used).findByLabelText("fresh = new (from the environment)"),
    ).toBeInTheDocument();
  });

  it("shows the active environment beside the URL, protected ones in red", async () => {
    await openPing();
    const chip = () => screen.getByRole("button", { name: /^Environment:/ });
    expect(chip()).toHaveTextContent("No environment");

    await pickEnvironment("Local");
    expect(chip()).toHaveTextContent("Local");
    expect(chip()).not.toHaveAttribute("data-color");

    await pickEnvironment("Production");
    expect(chip()).toHaveTextContent("Production");
    expect(within(chip()).getByLabelText("Protected")).toBeInTheDocument();
    expect(chip()).toHaveAttribute("data-color", "red");

    await userEvent.click(chip());
    expect(screen.getByRole("listbox", { name: "Environments" })).toHaveFocus();
  });

  it("lists environments with colour and lock, and picks one with the keyboard", async () => {
    await openPing();
    const trigger = await picker();
    expect(trigger).toHaveTextContent("No environment");

    await userEvent.click(trigger);
    const list = screen.getByRole("listbox", { name: "Environments" });
    const production = await within(list).findByRole("option", { name: /Production/ });
    expect(production).toHaveAttribute("data-color", "red");
    expect(within(production).getByLabelText("Protected")).toBeInTheDocument();
    expect(within(list).getByRole("option", { name: "No environment" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger).toHaveTextContent("Local");
    expect(trigger).toHaveFocus();

    await userEvent.click(trigger);
    await userEvent.keyboard("{ArrowDown}{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger).toHaveTextContent("Local");
  });

  it("colours an environment in the editor, shown in the picker and beside the URL", async () => {
    await openPing();
    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });
    await userEvent.click(within(editor).getByRole("button", { name: /Local/ }));
    const colours = await within(editor).findByRole("radiogroup", { name: "Colour" });
    expect(within(colours).getByRole("radio", { name: "None" })).toBeChecked();
    await userEvent.click(within(colours).getByRole("radio", { name: "Green" }));
    await userEvent.click(within(editor).getByRole("button", { name: "Save" }));
    expect((await screen.findAllByText("Saved")).length).toBeGreaterThan(0);
    expect(within(editor).getByRole("button", { name: /Local/ })).toHaveAttribute(
      "data-color",
      "green",
    );
    await userEvent.click(
      within(editor).getAllByRole("button", { name: "Close" }).at(-1) as HTMLElement,
    );

    await pickEnvironment("Local");
    expect(screen.getByRole("button", { name: /^Environment:/ })).toHaveAttribute(
      "data-color",
      "green",
    );
    expect(await picker()).toHaveAttribute("data-color", "green");
  });

  it("stores a secret, masks it, asks before a protected send and before saving it", async () => {
    await openPing();
    await setUrl("{{base}}/echo");
    await userEvent.click(screen.getByRole("tab", { name: /^Headers/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add header" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Header 1 name" }), "X-Api-Key");
    await userEvent.type(screen.getByRole("textbox", { name: "Header 1 value" }), "{{{{apiKey}}");
    await pickEnvironment("Production");

    expect(await within(await preview()).findByRole("alert")).toHaveTextContent(
      "No value in the keychain for: apiKey",
    );
    await closeDialog();
    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });
    expect(within(editor).getByRole("button", { name: /Production/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await userEvent.type(await within(editor).findByLabelText("Value of apiKey"), "sk-live-9999");
    await userEvent.click(within(editor).getByRole("button", { name: "Set" }));
    expect(await within(editor).findByText("set")).toBeInTheDocument();
    await userEvent.click(
      within(editor).getAllByRole("button", { name: "Close" }).at(-1) as HTMLElement,
    );

    const resolved = await within(await preview()).findByLabelText("Request as sent");
    expect(resolved).toHaveTextContent("X-Api-Key: ••••••");
    expect(resolved).not.toHaveTextContent("sk-live-9999");
    await closeDialog();
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: /protected environment/ })).getByRole("button", {
        name: "Send",
      }),
    );
    expect(await screen.findByText("200 OK")).toBeInTheDocument();

    await userEvent.clear(screen.getByRole("textbox", { name: "Header 1 value" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Header 1 value" }), "sk-live-9999");
    await userEvent.keyboard("{Control>}s{/Control}");
    const ask = await screen.findByRole("dialog", { name: "Save a secret's value?" });
    expect(ask).toHaveTextContent(/holds the value of the secret apiKey/);
    await userEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("unsaved")).toBeInTheDocument();

    await userEvent.keyboard("{Control>}s{/Control}");
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: "Save a secret's value?" })).getByRole(
        "button",
        { name: "Save anyway" },
      ),
    );
    await waitFor(() => {
      expect(screen.queryByLabelText("unsaved")).toBeNull();
    });
  });

  it("copies a secret's value through the backend, only once it is set", async () => {
    await openPing();
    await pickEnvironment("Production");
    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });
    await within(editor).findByLabelText("Value of apiKey");
    expect(within(editor).queryByRole("button", { name: "Copy apiKey" })).toBeNull();

    await userEvent.type(within(editor).getByLabelText("Value of apiKey"), "sk-live-9999");
    await userEvent.click(within(editor).getByRole("button", { name: "Set" }));
    await userEvent.click(await within(editor).findByRole("button", { name: "Copy apiKey" }));

    await waitFor(() => {
      expect(backendCopied()).toBe("sk-live-9999");
    });
    expect(await screen.findByText("Copied apiKey")).toBeInTheDocument();
  });

  it("duplicates an environment with its variables, but not its secret values", async () => {
    await openPing();
    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });
    await userEvent.click(within(editor).getByRole("button", { name: /Production/ }));
    await userEvent.type(await within(editor).findByLabelText("Value of apiKey"), "sk-live-9999");
    await userEvent.click(within(editor).getByRole("button", { name: "Set" }));
    expect(await within(editor).findByText("set")).toBeInTheDocument();

    await userEvent.click(within(editor).getByRole("button", { name: "Duplicate" }));
    const naming = await screen.findByRole("dialog", { name: "Duplicate environment" });
    expect(within(naming).getByRole("textbox", { name: "Name" })).toHaveValue("Production copy");
    await userEvent.click(within(naming).getByRole("button", { name: "Duplicate" }));

    const copy = await within(editor).findByRole("button", { name: /Production copy/ });
    expect(copy).toHaveAttribute("aria-current", "true");
    expect(await within(editor).findByRole("textbox", { name: "Environment name" })).toHaveValue(
      "Production copy",
    );
    expect(within(editor).getByRole("checkbox", { name: /Protected/ })).toBeChecked();
    expect(within(editor).getByDisplayValue("https://api.example.com")).toBeInTheDocument();
    expect(within(editor).getByRole("textbox", { name: "Secret 1 name" })).toHaveValue("apiKey");
    expect(within(editor).getByText("not set")).toBeInTheDocument();
    expect(await screen.findByText(/set its secrets again/)).toBeInTheDocument();
  });

  it("creates, edits and deletes an environment, and saves collection variables", async () => {
    await openPing();
    await userEvent.click(screen.getByRole("button", { name: "Edit environments" }));
    const editor = screen.getByRole("dialog", { name: "Environments" });

    await userEvent.click(within(editor).getByRole("button", { name: "New environment" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Staging{Enter}");
    await userEvent.click(await within(editor).findByRole("checkbox"));
    await userEvent.click(within(editor).getAllByRole("button", { name: "Add" })[0] as HTMLElement);
    await userEvent.type(within(editor).getByRole("textbox", { name: "Variables 1 name" }), "base");
    await userEvent.type(
      within(editor).getByRole("textbox", { name: "Variables 1 value" }),
      "https://staging",
    );
    await userEvent.click(within(editor).getByRole("button", { name: "Add secret" }));
    await userEvent.type(within(editor).getByRole("textbox", { name: "Secret 1 name" }), "token");
    await userEvent.click(within(editor).getByRole("button", { name: "Save" }));
    expect(
      await within(editor).findByRole("button", { name: /Staging.*Protected/ }),
    ).toBeInTheDocument();
    expect(await within(editor).findByText("not set")).toBeInTheDocument();

    await userEvent.click(within(editor).getByRole("button", { name: "Delete" }));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Delete environment?" })).getByRole("button", {
        name: "Delete",
      }),
    );
    await waitFor(() => {
      expect(within(editor).queryByRole("button", { name: /Staging/ })).toBeNull();
    });
    await userEvent.click(within(editor).getByRole("button", { name: "Add" }));
    await userEvent.type(
      within(editor).getByRole("textbox", { name: "Collection variables 1 name" }),
      "version",
    );
    await userEvent.click(within(editor).getByRole("button", { name: "Save" }));
    expect((await screen.findAllByText("Saved")).length).toBeGreaterThan(0);
  });
});

describe("examples", () => {
  it("saves edits as an example and keeps showing them, updates and deletes it", async () => {
    const tree = await openPing();
    await pickEnvironment("Local");
    await setUrl("http://localhost/echo?page=2");

    await userEvent.click(screen.getByRole("button", { name: "Save as example…" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Example name" }), "Page 2{Enter}");

    expect(await within(tree).findByRole("button", { name: /Page 2/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "URL" })).toHaveValue(
      "http://localhost/echo?page=2",
    );
    expect(screen.getByRole("combobox", { name: "Example" })).toHaveDisplayValue("Page 2");
    expect(screen.queryByLabelText("unsaved")).toBeNull();
    expect(await within(await preview()).findByLabelText("Request as sent")).toHaveTextContent(
      "echo?page=2",
    );
    await closeDialog();

    await setUrl("http://localhost/echo?page=3");
    await userEvent.click(screen.getByRole("button", { name: "Update example" }));
    await waitFor(() => {
      expect(screen.queryByLabelText("unsaved")).toBeNull();
    });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Example" }), "No example");
    await waitFor(() => {
      expect(screen.getByRole("textbox", { name: "URL" })).toHaveValue("http://localhost/echo");
    });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Example" }), "Page 2");
    await waitFor(() => {
      expect(screen.getByRole("textbox", { name: "URL" })).toHaveValue(
        "http://localhost/echo?page=3",
      );
    });
    await userEvent.click(screen.getByRole("button", { name: "Delete example" }));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Delete example?" })).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(screen.getByRole("combobox", { name: "Example" })).toHaveDisplayValue("No example");
  });

  it("opens a request with an example picked from the tree, and refuses a path change", async () => {
    const tree = await openPing();
    await setUrl("http://localhost/echo?x=1");
    await userEvent.click(screen.getByRole("button", { name: "Save as example…" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Example name" }), "X{Enter}");
    await within(tree).findByRole("button", { name: /↳ X/ });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Example" }), "No example");

    await userEvent.click(within(tree).getByRole("button", { name: /↳ X/ }));
    expect(screen.getByRole("combobox", { name: "Example" })).toHaveDisplayValue("X");

    await setUrl("http://localhost/other");
    await userEvent.click(screen.getByRole("button", { name: "Save as example…" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Example name" }), "Bad{Enter}");
    expect(await screen.findByText(/keeps the request's method and path/)).toBeInTheDocument();
  });
});
