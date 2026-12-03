import { ConfirmDialog } from "@roost/ui";

import { useSecretPrompt } from "./saveTab";

/** Asks before a request holding a secret's value is written to its file. */
export function SecretSaveDialog() {
  const reason = useSecretPrompt((s) => s.reason);
  if (reason === null) return null;
  const { reply } = useSecretPrompt.getState();
  return (
    <ConfirmDialog
      title="Save a secret's value?"
      message={`${reason} Saving anyway writes the value into the file, in plain text.`}
      confirmLabel="Save anyway"
      onCancel={() => {
        reply(false);
      }}
      onConfirm={() => {
        reply(true);
      }}
    />
  );
}
