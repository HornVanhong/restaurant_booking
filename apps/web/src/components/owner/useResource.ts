"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import type { MessageKey } from "@/lib/i18n/translate";

interface State<T> {
  key: string;
  data: T | null;
  error: MessageKey | null;
  status: number;
}

/**
 * Loads data for one page. It loads again when `key` changes, on `reload()`, and when Next.js shows a kept page again
 * (SPEC-005 §2.10), while what is already on screen stays there.
 */
export function useResource<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<State<T>>({ key, data: null, error: null, status: 0 });
  const [version, setVersion] = useState(0);
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });

  useEffect(() => {
    let stale = false;
    loader.current().then(
      (data) => !stale && setState({ key, data, error: null, status: 200 }),
      (err: unknown) =>
        !stale &&
        setState((s) => ({
          key,
          data: s.key === key ? s.data : null,
          error: errorMessageKey(err),
          status: err instanceof ApiError ? err.status : 0,
        })),
    );
    return () => {
      stale = true;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback(
    (update: T | ((current: T) => T)) =>
      setState((s) =>
        s.data === null ? s : { ...s, data: typeof update === "function" ? (update as (c: T) => T)(s.data) : update },
      ),
    [],
  );

  return {
    data: state.data,
    error: state.error,
    status: state.status,
    /** The answer for the current key has not arrived yet. */
    loading: state.key !== key || (state.data === null && !state.error),
    reload,
    setData,
  };
}
