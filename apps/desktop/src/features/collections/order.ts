/** Moving a node among its siblings: the orders to write. Pure. */
import type { Node } from "../../ipc";

const STEP = 10;

type Placed = { path: string; order: number };

const placed = (node: Node): Placed =>
  node.kind === "broken" ? { path: node.path, order: 0 } : { path: node.path, order: node.order };

/** The writes that move `siblings[index]` by `delta` (−1 up, +1 down): siblings are renumbered
 * 10, 20, … and only those whose order changes are written. */
export function moves(siblings: Node[], index: number, delta: -1 | 1): Placed[] {
  const target = index + delta;
  if (target < 0 || target >= siblings.length) return [];
  const list = siblings.map(placed);
  const moved = list.splice(index, 1);
  list.splice(target, 0, ...moved);
  return list
    .map((p, i) => ({ path: p.path, order: (i + 1) * STEP, before: p.order }))
    .filter((p) => p.order !== p.before)
    .map(({ path, order }) => ({ path, order }));
}

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Folders, then requests, then files that cannot be read (which keep their places). */
const rank = (node: Node): number => ({ folder: 0, request: 1, broken: 2 })[node.kind];

function compareByName(a: Node, b: Node): number {
  const ranked = rank(a) - rank(b);
  if (ranked !== 0 || a.kind === "broken" || b.kind === "broken") return ranked;
  return byName.compare(a.name, b.name);
}

/** The writes that sort `children` by name: folders first, then requests, each A to Z (case
 * ignored, numbers in numeric order). Renumbered 10, 20, …; only changed orders are written,
 * and never a file that cannot be read. */
export function sortedByName(children: Node[]): Placed[] {
  return [...children]
    .sort(compareByName)
    .map((node, i) => ({ node, order: (i + 1) * STEP }))
    .filter(({ node, order }) => node.kind !== "broken" && node.order !== order)
    .map(({ node, order }) => ({ path: node.path, order }));
}

export type DropPosition = "before" | "after" | "into";

/** What a drop does: `move` the dragged node into `into` when its parent changes, then write
 * `writes` (paths as before the move). */
export type DropPlan = { into: string; move: boolean; writes: Placed[] };

const parentOf = (path: string) => path.split("/").slice(0, -1).join("/");
const isWithin = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);

function find(nodes: Node[], path: string): Node | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (node.kind === "folder" && path.startsWith(`${node.path}/`))
      return find(node.children, path);
  }
  return null;
}

/** The children of `folder` (`""`: the collection), or `null` when it is not a folder. */
function childrenOf(tree: Node[], folder: string): Node[] | null {
  if (folder === "") return tree;
  const node = find(tree, folder);
  return node?.kind === "folder" ? node.children : null;
}

/** Where the dragged node lands: the folder and the index among the others there. */
function destination(
  tree: Node[],
  dragged: string,
  target: string,
  position: DropPosition,
): { into: string; others: Node[]; index: number } | null {
  const into = position === "into" ? target : parentOf(target);
  const siblings = childrenOf(tree, into);
  if (siblings === null) return null;
  const others = siblings.filter((n) => n.path !== dragged);
  if (position === "into") return { into, others, index: others.length };
  const at = others.findIndex((n) => n.path === target);
  if (at === -1) return null;
  return { into, others, index: position === "before" ? at : at + 1 };
}

/** Plans dropping `dragged` before or after `target`, or into the folder `target` (`""`: the
 * collection), task 11.2. Siblings are renumbered 10, 20, … and only changed orders written;
 * `null` when the drop changes nothing or would put a folder inside itself. */
export function planDrop(
  tree: Node[],
  dragged: string,
  target: string,
  position: DropPosition,
): DropPlan | null {
  const node = find(tree, dragged);
  if (node === null || dragged === target) return null;
  const spot = destination(tree, dragged, target, position);
  if (spot === null || isWithin(spot.into, dragged)) return null;
  const move = spot.into !== parentOf(dragged);
  if (position === "into" && !move) return null;
  const list = [...spot.others.slice(0, spot.index), node, ...spot.others.slice(spot.index)];
  const writes = list
    .map((n, i) => ({ ...placed(n), order: (i + 1) * STEP, before: placed(n).order }))
    .filter((p) => p.order !== p.before || (move && p.path === dragged))
    .map(({ path, order }) => ({ path, order }));
  return writes.length === 0 ? null : { into: spot.into, move, writes };
}

/** The share of a folder row, from its top, that drops before the folder rather than into it. */
const FOLDER_BEFORE_SHARE = 0.25;

/** Where over a row the pointer drops (task 11.3): a request's upper half is before it, the lower
 * half after; a folder's upper quarter is before it, the rest into it. Without a usable size
 * (no layout), after a request and into a folder. */
export function dropPosition(
  kind: "request" | "folder",
  offsetY: number,
  height: number,
): DropPosition {
  const share = height > 0 && Number.isFinite(offsetY) ? offsetY / height : null;
  if (kind === "folder") return share !== null && share < FOLDER_BEFORE_SHARE ? "before" : "into";
  return share !== null && share < 0.5 ? "before" : "after";
}
