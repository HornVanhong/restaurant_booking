"use client";

import { useCallback, useState } from "react";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Fields the user changed stay; every other field takes the newly loaded value. */
function rebase<D extends object>(draft: D, before: D, after: D): D {
  const merged = { ...after };
  for (const key of Object.keys(draft) as (keyof D)[]) {
    if (!same(draft[key], before[key])) merged[key] = draft[key];
  }
  return merged;
}

/**
 * Form state over saved data. When the saved data is loaded again, unsaved edits are kept field by field. `toDraft`
 * must be a stable module function.
 */
export function useDraft<S, D extends object>(saved: S, toDraft: (saved: S) => D) {
  const [state, setState] = useState(() => ({ saved, draft: toDraft(saved) }));
  if (state.saved !== saved) {
    setState({ saved, draft: rebase(state.draft, toDraft(state.saved), toDraft(saved)) });
  }
  const set = useCallback(
    (change: Partial<D>) => setState((s) => ({ ...s, draft: { ...s.draft, ...change } })),
    [],
  );
  const reset = useCallback((next: S) => setState({ saved: next, draft: toDraft(next) }), [toDraft]);
  return { draft: state.draft, set, reset };
}
