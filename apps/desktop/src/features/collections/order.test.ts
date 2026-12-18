import { describe, expect, it } from "vitest";

import type { Node } from "../../ipc";
import { dropPosition, moves, planDrop, sortedByName } from "./order";

const request = (path: string, order: number): Node => ({
  kind: "request",
  path,
  name: path,
  order,
  method: "GET",
  examples: [],
});

describe("moving among siblings", () => {
  const siblings: Node[] = [
    request("a", 10),
    { kind: "folder", path: "f", name: "F", order: 20, children: [] },
    request("c", 30),
  ];

  it("swaps with the neighbour and writes only what changes", () => {
    expect(moves(siblings, 2, -1)).toEqual([
      { path: "c", order: 20 },
      { path: "f", order: 30 },
    ]);
    expect(moves(siblings, 0, 1)).toEqual([
      { path: "f", order: 10 },
      { path: "a", order: 20 },
    ]);
  });

  it("renumbers equal orders", () => {
    expect(moves([request("x", 0), request("y", 0)], 1, -1)).toEqual([
      { path: "y", order: 10 },
      { path: "x", order: 20 },
    ]);
  });

  it("does nothing past the ends", () => {
    expect(moves(siblings, 0, -1)).toEqual([]);
    expect(moves(siblings, 2, 1)).toEqual([]);
  });
});

describe("planning a drop", () => {
  const folder = (path: string, order: number, children: Node[]): Node => ({
    kind: "folder",
    path,
    name: path,
    order,
    children,
  });
  const tree: Node[] = [
    request("a.req.toml", 10),
    folder("users", 20, [request("users/list.req.toml", 10), folder("users/admin", 20, [])]),
    request("c.req.toml", 30),
  ];

  it("reorders within a folder, writing only what changes", () => {
    expect(planDrop(tree, "c.req.toml", "a.req.toml", "before")).toEqual({
      into: "",
      move: false,
      writes: [
        { path: "c.req.toml", order: 10 },
        { path: "a.req.toml", order: 20 },
        { path: "users", order: 30 },
      ],
    });
    expect(planDrop(tree, "a.req.toml", "users", "after")).toEqual({
      into: "",
      move: false,
      writes: [
        { path: "users", order: 10 },
        { path: "a.req.toml", order: 20 },
      ],
    });
  });

  it("moves into another folder at the drop position", () => {
    expect(planDrop(tree, "c.req.toml", "users/list.req.toml", "after")).toEqual({
      into: "users",
      move: true,
      writes: [
        { path: "c.req.toml", order: 20 },
        { path: "users/admin", order: 30 },
      ],
    });
  });

  it("moves into a folder or the collection, last", () => {
    expect(planDrop(tree, "a.req.toml", "users/admin", "into")).toEqual({
      into: "users/admin",
      move: true,
      writes: [{ path: "a.req.toml", order: 10 }],
    });
    expect(planDrop(tree, "users/list.req.toml", "", "into")).toEqual({
      into: "",
      move: true,
      writes: [{ path: "users/list.req.toml", order: 40 }],
    });
  });

  it("does nothing for a drop that changes nothing or cannot be done", () => {
    expect(planDrop(tree, "a.req.toml", "a.req.toml", "before")).toBeNull();
    expect(planDrop(tree, "a.req.toml", "users", "before")).toBeNull();
    expect(planDrop(tree, "a.req.toml", "", "into")).toBeNull();
    expect(planDrop(tree, "users", "users/admin", "into")).toBeNull();
    expect(planDrop(tree, "users", "users/list.req.toml", "before")).toBeNull();
    expect(planDrop(tree, "a.req.toml", "c.req.toml", "into")).toBeNull();
    expect(planDrop(tree, "gone", "a.req.toml", "before")).toBeNull();
    expect(planDrop(tree, "a.req.toml", "gone.req.toml", "after")).toBeNull();
  });
});

describe("dropPosition", () => {
  it("splits a request row in halves and a folder row at a quarter", () => {
    expect(dropPosition("request", 4, 20)).toBe("before");
    expect(dropPosition("request", 12, 20)).toBe("after");
    expect(dropPosition("folder", 4, 20)).toBe("before");
    expect(dropPosition("folder", 6, 20)).toBe("into");
  });

  it("falls back to after a request and into a folder without a usable size", () => {
    expect(dropPosition("request", Number.NaN, 0)).toBe("after");
    expect(dropPosition("folder", 3, 0)).toBe("into");
  });
});

describe("sorting by name", () => {
  const folder = (path: string, name: string, order: number): Node => ({
    kind: "folder",
    path,
    name,
    order,
    children: [],
  });
  const named = (path: string, name: string, order: number): Node => ({
    kind: "request",
    path,
    name,
    order,
    method: "GET",
    examples: [],
  });

  it("puts folders first, each group A to Z ignoring case and with numbers in order; Pets keeps 30", () => {
    const children: Node[] = [
      named("ping", "Ping", 10),
      folder("users", "users", 20),
      folder("pets", "Pets", 30),
      folder("v10", "Item 10", 40),
      folder("v2", "Item 2", 50),
      named("auth", "auth", 60),
    ];
    expect(sortedByName(children)).toEqual([
      { path: "v2", order: 10 },
      { path: "v10", order: 20 },
      { path: "users", order: 40 },
      { path: "auth", order: 50 },
      { path: "ping", order: 60 },
    ]);
  });

  it("writes only the orders that change, nothing when already sorted", () => {
    const children: Node[] = [folder("b", "B", 10), folder("a", "A", 20), named("c", "C", 30)];
    expect(sortedByName(children)).toEqual([
      { path: "a", order: 10 },
      { path: "b", order: 20 },
    ]);
    expect(sortedByName([folder("a", "A", 10), named("c", "C", 20)])).toEqual([]);
  });

  it("leaves files that cannot be read where they are, after the rest", () => {
    const children: Node[] = [
      { kind: "broken", path: "bad.req.toml", error: "x" },
      named("a", "A", 10),
    ];
    expect(sortedByName(children)).toEqual([]);
  });
});
