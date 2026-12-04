import { CurlImportDialog } from "../curl/CurlImportDialog";
import { EnvironmentEditor } from "../environments/EnvironmentEditor";
import { useEnvironmentEditor } from "../environments/environmentEditorStore";
import { InteropImportDialog } from "../interop/InteropImportDialog";
import { SpecImportDialog } from "../openapi/SpecImportDialog";
import { SettingsDialog } from "../settings/SettingsDialog";
import { useDialogs } from "./dialogsStore";

/** The environment editor, when the sidebar or a variable opened it. */
function EnvironmentEditorHost() {
  const target = useEnvironmentEditor((s) => s.target);
  const close = useEnvironmentEditor((s) => s.close);
  if (target === null) return null;
  return (
    <EnvironmentEditor
      key={`${target.root}:${String(target.selected)}`}
      root={target.root}
      initial={target.selected}
      onClose={close}
    />
  );
}

/** The app-wide dialogs that are open, if any. */
export function AppDialogs() {
  return (
    <>
      <AppDialog />
      <EnvironmentEditorHost />
    </>
  );
}

function AppDialog() {
  const open = useDialogs((s) => s.open);
  const close = useDialogs((s) => s.close);
  switch (open) {
    case "curl":
      return <CurlImportDialog onClose={close} />;
    case "openapi":
      return <SpecImportDialog onClose={close} />;
    case "interop":
      return <InteropImportDialog onClose={close} />;
    case "settings":
      return <SettingsDialog onClose={close} />;
    case null:
      return null;
  }
}
