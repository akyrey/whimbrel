import { Button, ConfirmDialog, toast } from "@roost/ui";
import { useState } from "react";

import { exampleOverlay, toAppError } from "../../ipc";
import { useCollections } from "../collections/collectionsStore";
import { NameDialog } from "../collections/NameDialog";
import { type Tab, exampleEdited, pickedExample } from "../tabs/model";
import { saveTab } from "../tabs/saveTab";
import { useTabs } from "../tabs/tabsStore";

type Dialog = { kind: "new" } | { kind: "delete" } | { kind: "switch"; to: string | null } | null;

async function attempt(what: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (caught) {
    toast.error(`Could not ${what}: ${toAppError(caught).message}`);
  }
}

const findTab = (id: string): Tab | undefined => useTabs.getState().tabs.find((t) => t.id === id);

/** Records the editor's inputs as a new example and picks it: the editor keeps showing them,
 * over the request as saved. Saves when the tab has a file. */
async function addExample(tab: Tab, name: string): Promise<void> {
  const base = tab.example?.base ?? tab.saved.request;
  const example = await exampleOverlay(base, tab.draft.request, crypto.randomUUID(), name);
  const last = Math.max(0, ...tab.draft.examples.map((e) => e.order));
  useTabs.getState().addExample(tab.id, { ...example, order: last + 10 }, base);
  await persist(tab.id);
}

/** Saves the tab when it has a file (a picked example's edits go into it), and shows the
 * change in the tree. */
async function persist(id: string): Promise<void> {
  const file = findTab(id)?.file;
  if (!file) return;
  if (!(await saveTab(id))) return;
  await useCollections.getState().refresh(file.root);
}

const pick = (id: string, exampleId: string | null) =>
  attempt("show the example", () => useTabs.getState().pickExample(id, exampleId));

/** Saved examples of the request: pick one to send with, apply, save, update, delete (FR-2.8). */
export function ExamplesBar({ tab }: { tab: Tab }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const picked = pickedExample(tab);
  const edited = exampleEdited(tab);
  const close = () => {
    setDialog(null);
  };

  return (
    <div className="flex items-center gap-2 text-sm">
      <select
        aria-label="Example"
        className="input w-48"
        value={picked?.id ?? ""}
        onChange={(e) => {
          const to = e.target.value === "" ? null : e.target.value;
          if (edited) setDialog({ kind: "switch", to });
          else void pick(tab.id, to);
        }}
      >
        <option value="">No example</option>
        {tab.draft.examples.map((example) => (
          <option key={example.id} value={example.id}>
            {example.name}
          </option>
        ))}
      </select>
      {picked && (
        <span className="text-xs text-zinc-400">
          {edited ? "Editing the example (unsaved)" : "Editing the example"}
        </span>
      )}
      <Button
        onClick={() => {
          setDialog({ kind: "new" });
        }}
      >
        Save as example…
      </Button>
      {picked && (
        <>
          <Button
            disabled={!edited}
            onClick={() => void attempt("update the example", () => persist(tab.id))}
          >
            Update example
          </Button>
          <Button
            onClick={() => {
              setDialog({ kind: "delete" });
            }}
          >
            Delete example
          </Button>
        </>
      )}
      {dialog?.kind === "new" && (
        <NameDialog
          title="Save as example"
          label="Example name"
          initial=""
          confirmLabel="Save"
          onCancel={close}
          onSubmit={(name) => {
            close();
            void attempt("save the example", () => addExample(tab, name));
          }}
        />
      )}
      {dialog?.kind === "switch" && (
        <ConfirmDialog
          title="Discard the example's edits?"
          message={`The unsaved edits to "${picked?.name ?? ""}" are lost.`}
          confirmLabel="Discard"
          onCancel={close}
          onConfirm={() => {
            close();
            void pick(tab.id, dialog.to);
          }}
        />
      )}
      {dialog?.kind === "delete" && picked && (
        <ConfirmDialog
          title="Delete example?"
          message={`"${picked.name}" is removed from the request.`}
          confirmLabel="Delete"
          onCancel={close}
          onConfirm={() => {
            close();
            void attempt("delete the example", async () => {
              await useTabs.getState().pickExample(tab.id, null);
              useTabs.getState().edit(tab.id, (d) => ({
                ...d,
                examples: d.examples.filter((e) => e.id !== picked.id),
              }));
              await persist(tab.id);
            });
          }}
        />
      )}
    </div>
  );
}
