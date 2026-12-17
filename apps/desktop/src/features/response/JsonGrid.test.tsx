import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { JsonGrid } from "./JsonGrid";
import { jsonTable } from "./format";

const table = jsonTable(
  JSON.stringify([
    { id: 1, name: "ada", tags: ["math"] },
    { id: 2, name: "grace", tags: [] },
  ]),
);

beforeEach(() => {
  // jsdom does not lay out; the grid virtualises what fits.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const cell = (row: number, col: number) =>
  screen.getAllByRole("row")[row + 1]?.querySelector(`[aria-colindex="${String(col + 2)}"]`) as
    HTMLElement | undefined;

describe("JSON table (Roost v0.2.0 grid features, no app props)", () => {
  it("finds text in the rows with Mod-F", async () => {
    if (!table) throw new Error("not a table");
    render(<JsonGrid table={table} />);

    act(() => {
      fireEvent.keyDown(screen.getByRole("grid"), { key: "f", ctrlKey: true });
    });
    const bar = screen.getByRole("search", { name: "Find in grid" });
    await userEvent.type(within(bar).getByRole("searchbox", { name: "Find" }), "grace");

    expect(within(bar).getByText(/1 of 1/)).toBeInTheDocument();
  });

  it("shows a row as a list of names and values from a cell's menu", async () => {
    if (!table) throw new Error("not a table");
    render(<JsonGrid table={table} />);
    const target = cell(1, 1);
    if (!target) throw new Error("no cell");

    fireEvent.contextMenu(target, { clientX: 10, clientY: 10 });
    await userEvent.click(screen.getByRole("menuitem", { name: "Show this row as a list" }));

    const list = screen.getByRole("grid", { name: "Row 2" });
    expect(within(list).getByText("grace")).toBeInTheDocument();
    expect(within(list).getByText("[]")).toBeInTheDocument();
  });
});
