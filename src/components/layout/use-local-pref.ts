"use client";

import { useCallback, useSyncExternalStore } from "react";

const subs = new Set<() => void>();
function subscribe(cb: () => void) {
  subs.add(cb);
  return () => subs.delete(cb);
}

/** A tiny persisted UI preference (PRD 16.1 allows localStorage for these). */
export function useLocalPref(key: string, fallback: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  const set = useCallback(
    (v: string) => {
      try {
        window.localStorage.setItem(key, v);
      } catch {
        /* ignore */
      }
      subs.forEach((s) => s());
    },
    [key],
  );
  return [value, set] as const;
}

const mqSubs = (query: string) => (cb: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export function useMediaQuery(query: string, serverValue = false) {
  return useSyncExternalStore(mqSubs(query), () => window.matchMedia(query).matches, () => serverValue);
}
