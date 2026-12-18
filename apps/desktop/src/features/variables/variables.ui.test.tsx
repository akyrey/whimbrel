import { clearMocks } from "@tauri-apps/api/mocks";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { App } from "../../App";
import { secretSet } from "../../ipc";
import { DEMO_ROOT, installMockBackend } from "../../test/mockBackend";
import { backendCopied } from "../../test/mockClipboard";
import { useCollections } from "../collections/collectionsStore";
import { useEnvironments } from "../environments/environmentsStore";
import { useTabs } from "../tabs/tabsStore";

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

async function chooseEnvironment(tree: HTMLElement, name: string) {
  await userEvent.click(within(tree).getByRole("button", { name: /^Environment \(/ }));
  const list = within(tree).getByRole("listbox", { name: "Environments" });
  await userEvent.click(
    await within(list).findByRole("option", { name: new RegExp(`^${name}`, "i") }),
  );
}

it("{{ completes variables in scope and the used ones explain themselves", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Open…" }));
  const tree = await screen.findByRole("region", { name: "Demo API" });
  await chooseEnvironment(tree, "Local");
  await userEvent.click(within(tree).getByRole("button", { name: /Ping/ }));
  const url = await screen.findByRole("textbox", { name: "URL" });

  await userEvent.clear(url);
  await userEvent.type(url, "{{{{ba");
  const list = await screen.findByRole("listbox", { name: "Variables" });
  expect(within(list).getByRole("option", { name: /base/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await userEvent.keyboard("{Enter}");
  await userEvent.type(url, "/x?u={{{{nope}}");

  expect(url).toHaveValue("{{base}}/x?u={{nope}}");
  const used = screen.getByRole("list", { name: "Variables used" });
  await waitFor(() => {
    expect(
      within(used).getByLabelText("base = http://localhost (from the environment)"),
    ).toBeInTheDocument();
  });
  expect(within(used).getByLabelText("nope is not defined")).toBeInTheDocument();

  await userEvent.type(url, "&t={{{{$");
  expect(await screen.findByRole("listbox", { name: "Variables" })).toHaveTextContent("$uuid");
  await userEvent.keyboard("{ArrowDown}{ArrowUp}{Escape}");
  expect(screen.queryByRole("listbox", { name: "Variables" })).toBeNull();
});

/** Places `element` at a fixed rectangle, as layout would (jsdom has none). */
function placeAt(element: Element, left: number, width: number): void {
  const rect = {
    left,
    right: left + width,
    top: 10,
    bottom: 30,
    width,
    height: 20,
    x: left,
    y: 10,
  };
  element.getBoundingClientRect = () => ({ ...rect, toJSON: () => rect });
}

it("hovering a variable in the URL or in the used row shows its value and source", async () => {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Open…" }));
  const tree = await screen.findByRole("region", { name: "Demo API" });
  await chooseEnvironment(tree, "Local");
  await userEvent.click(within(tree).getByRole("button", { name: /Ping/ }));
  const url = await screen.findByRole("textbox", { name: "URL" });
  await userEvent.clear(url);
  await userEvent.type(url, "{{{{base}}/x?u={{{{nope}}");

  const base = document.querySelector('[data-variable="base"]');
  const nope = document.querySelector('[data-variable="nope"]');
  if (!base || !nope) throw new Error("variables are not marked in the URL");
  placeAt(base, 0, 60);
  placeAt(nope, 100, 60);
  await waitFor(() => {
    expect(base).toHaveAttribute("data-known", "true");
  });
  expect(nope).toHaveAttribute("data-known", "false");

  fireEvent.mouseMove(url, { clientX: 20, clientY: 20 });
  const tip = await screen.findByRole("dialog", { name: "Variable base" });
  expect(tip).toHaveTextContent("http://localhost");
  expect(tip).toHaveTextContent("From the environment");

  fireEvent.mouseMove(url, { clientX: 120, clientY: 20 });
  expect(screen.getByRole("dialog", { name: "Variable nope" })).toHaveTextContent(
    "Not defined here",
  );
  fireEvent.mouseMove(url, { clientX: 80, clientY: 20 });
  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: /^Variable / })).toBeNull();
  });

  const used = screen.getByRole("list", { name: "Variables used" });
  await userEvent.hover(within(used).getByText("base"));
  expect(screen.getByRole("dialog", { name: "Variable base" })).toHaveTextContent(
    "http://localhost",
  );
  await userEvent.unhover(within(used).getByText("base"));
  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: /^Variable / })).toBeNull();
  });
});

async function openWithUrl(environment: string, typed: string) {
  render(<App />);
  await userEvent.click(screen.getByRole("button", { name: "Open…" }));
  const tree = await screen.findByRole("region", { name: "Demo API" });
  await chooseEnvironment(tree, environment);
  await userEvent.click(within(tree).getByRole("button", { name: /Ping/ }));
  const url = await screen.findByRole("textbox", { name: "URL" });
  await userEvent.clear(url);
  await userEvent.type(url, typed);
  return url;
}

/** Hovers `name` in the used row, then moves onto its card, which stays. */
async function cardOf(name: string) {
  const used = screen.getByRole("list", { name: "Variables used" });
  await waitFor(() => {
    expect(within(used).getByText(name)).toBeInTheDocument();
  });
  fireEvent.mouseEnter(within(used).getByText(name));
  const card = await screen.findByRole("dialog", { name: `Variable ${name}` });
  fireEvent.mouseLeave(within(used).getByText(name));
  fireEvent.mouseEnter(card);
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(card).toBeInTheDocument();
  return card;
}

it("a variable's card stays under the pointer, copies its value and opens where it is set", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  await openWithUrl("local", "{{{{base}}/x?u={{{{nope}}");

  const base = await cardOf("base");
  await waitFor(() => {
    expect(within(base).getByRole("button", { name: "Copy value" })).toBeEnabled();
  });
  await userEvent.click(within(base).getByRole("button", { name: "Copy value" }));
  expect(writeText).toHaveBeenCalledWith("http://localhost");
  await userEvent.click(within(base).getByRole("button", { name: "Edit in environment" }));

  const editor = await screen.findByRole("dialog", { name: "Environments" });
  expect(within(editor).getByRole("button", { name: /Local/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(screen.queryByRole("dialog", { name: "Variable base" })).toBeNull();
  await userEvent.click(
    within(editor).getAllByRole("button", { name: "Close" }).at(-1) as HTMLElement,
  );

  const nope = await cardOf("nope");
  expect(within(nope).queryByRole("button", { name: "Copy value" })).toBeNull();
  expect(within(nope).getByRole("button", { name: "Define in environment" })).toBeInTheDocument();
});

it("a secret's card has the backend copy its value", async () => {
  await secretSet(DEMO_ROOT, "production", "apiKey", "sk-live-9999");
  await openWithUrl("production", "{{{{base}}/?k={{{{apiKey}}");

  const card = await cardOf("apiKey");
  expect(card).not.toHaveTextContent("sk-live-9999");
  await userEvent.click(within(card).getByRole("button", { name: "Copy value" }));

  await waitFor(() => {
    expect(backendCopied()).toBe("sk-live-9999");
  });
  expect(document.body).not.toHaveTextContent("sk-live-9999");
});

it("a focused variable copies with C and opens its editor with E", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  await openWithUrl("local", "{{{{base}}/x");
  const used = screen.getByRole("list", { name: "Variables used" });
  await waitFor(() => {
    expect(within(used).getByLabelText(/^base = /)).toBeInTheDocument();
  });
  within(used)
    .getByLabelText(/^base = /)
    .focus();
  expect(await screen.findByRole("dialog", { name: "Variable base" })).toBeInTheDocument();

  await userEvent.keyboard("c");
  expect(writeText).toHaveBeenCalledWith("http://localhost");
  await userEvent.keyboard("e");

  const editor = await screen.findByRole("dialog", { name: "Environments" });
  expect(within(editor).getByRole("button", { name: /Local/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
});
