const METHOD_CLASS: Readonly<Record<string, string>> = {
  GET: "text-emerald-400",
  POST: "text-amber-300",
  PUT: "text-sky-300",
  PATCH: "text-violet-300",
  DELETE: "text-rose-400",
};

/** The text colour of an HTTP method's label, in the tree and the tabs. */
export const methodClass = (method: string): string => METHOD_CLASS[method] ?? "text-zinc-400";
