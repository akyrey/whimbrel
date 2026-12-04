/** What the mocked backend wrote to the system clipboard (secret_copy, oauth_token_copy). */
let copied: string | null = null;

export const backendCopy = (value: string): void => {
  copied = value;
};

/** The last value the backend copied, if any since `resetBackendClipboard`. */
export const backendCopied = (): string | null => copied;

export const resetBackendClipboard = (): void => {
  copied = null;
};
