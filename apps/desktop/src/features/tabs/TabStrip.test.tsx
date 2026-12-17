import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { TabStrip } from "./TabStrip";
import { looseTab } from "./model";
import { NEW_REQUEST } from "./model";
import { useOpenTabsList } from "./openTabsListStore";
import { useTabs } from "./tabsStore";

const request = (name: string, method = "GET") => ({
  ...NEW_REQUEST,
  name,
  request: { ...NEW_REQUEST.request, method, url: `https://api.test/${name}` },
});

/** Loose tabs saved as themselves, so closing them does not ask. */
function openTabs(...names: string[]) {
  const tabs = names.map((name) => ({
    ...looseTab(name, request(name, name === "Create" ? "POST" : "GET")),
    file: { root: "/c", path: `${name}.req.toml` },
  }));
  useTabs.setState({ tabs, activeId: tabs[0]?.id ?? null });
}

const middleClick = (element: Element) => {
  fireEvent.mouseDown(element, { button: 1 });
  fireEvent(element, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
};

beforeEach(() => {
  useTabs.setState({ tabs: [], activeId: null });
  useOpenTabsList.setState({ open: false });
});

afterEach(() => {
  cleanup();
});

describe("tab strip", () => {
  it("closes a tab with the middle mouse button", () => {
    openTabs("Users", "Orders");
    render(<TabStrip />);

    middleClick(screen.getByRole("tab", { name: /Orders/ }));

    expect(screen.queryByRole("tab", { name: /Orders/ })).toBeNull();
    expect(screen.getByRole("tab", { name: /Users/ })).toBeInTheDocument();
  });

  it("asks before a middle click closes a tab with unsaved edits", () => {
    openTabs("Users");
    useTabs.getState().edit("Users", (d) => ({ ...d, name: "Users 2" }));
    render(<TabStrip />);

    middleClick(screen.getByRole("tab", { name: /Users 2/ }));

    expect(screen.getByRole("dialog", { name: "Close without saving?" })).toBeInTheDocument();
  });

  it("shows each tab's method, and lists every open tab to find and switch to", async () => {
    openTabs("Users", "Create", "Orders");
    render(<TabStrip />);
    expect(within(screen.getByRole("tab", { name: /Create/ })).getByText("POST")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "All open tabs (3)" }));
    const list = screen.getByRole("dialog", { name: "Open tabs" });
    await userEvent.type(within(list).getByRole("searchbox", { name: "Find a tab" }), "ord");
    expect(within(list).queryByRole("option", { name: /Users/ })).toBeNull();
    await userEvent.keyboard("{Enter}");

    expect(useTabs.getState().activeId).toBe("Orders");
    expect(screen.queryByRole("dialog", { name: "Open tabs" })).toBeNull();
  });

  it("closes a tab from the list of open tabs", async () => {
    openTabs("Users", "Orders");
    render(<TabStrip />);

    await userEvent.click(screen.getByRole("button", { name: "All open tabs (2)" }));
    const list = screen.getByRole("dialog", { name: "Open tabs" });
    await userEvent.click(within(list).getByRole("button", { name: "Close Users" }));

    expect(useTabs.getState().tabs.map((t) => t.id)).toEqual(["Orders"]);
  });

  it("finds a tab by its URL or file and marks unsaved ones in the list", async () => {
    openTabs("Users", "Orders");
    useTabs.getState().edit("Users", (d) => ({ ...d, name: "Users 2" }));
    render(<TabStrip />);

    await userEvent.click(screen.getByRole("button", { name: "All open tabs (2)" }));
    const list = screen.getByRole("dialog", { name: "Open tabs" });
    const users = within(list).getByRole("option", { name: /Users 2/ });
    expect(within(users).getByLabelText("unsaved")).toBeInTheDocument();
    expect(within(users).getByText("GET")).toBeInTheDocument();
    expect(within(users).getByText("Users.req.toml")).toBeInTheDocument();

    const search = within(list).getByRole("searchbox", { name: "Find a tab" });
    await userEvent.type(search, "api.test/orders");
    expect(
      within(list)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual([expect.stringContaining("Orders")]);
    await userEvent.clear(search);
    await userEvent.type(search, "users.req");
    expect(within(list).getAllByRole("option")).toHaveLength(1);
  });

  it("closes the list with Escape", async () => {
    openTabs("Users", "Orders");
    render(<TabStrip />);

    await userEvent.click(screen.getByRole("button", { name: "All open tabs (2)" }));
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Open tabs" })).toBeNull();
  });
});
