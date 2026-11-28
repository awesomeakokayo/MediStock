"use client";

import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { MediStockUiServices, ServiceKey, ServiceRegistry } from "./contract";
import { SERVICE_NEEDS, type ServiceNeed } from "./needs";
import { registry as defaultRegistry } from "./registry";

type FnOf<K extends ServiceKey> = K extends `${infer G extends keyof MediStockUiServices}.${infer M}`
  ? M extends keyof MediStockUiServices[G]
    ? MediStockUiServices[G][M] extends (...args: infer A) => Promise<infer R>
      ? (...args: A) => Promise<R>
      : never
    : never
  : never;

export type ArgsOf<K extends ServiceKey> = Parameters<FnOf<K>>;
export type ResultOf<K extends ServiceKey> = Awaited<ReturnType<FnOf<K>>>;

export type QueryState<T> =
  | { status: "loading" }
  | { status: "waiting"; reason: string }
  | { status: "ok"; data: T }
  | { status: "unavailable"; key: ServiceKey; need: ServiceNeed }
  | { status: "error"; key: ServiceKey; message: string };

const ServicesContext = createContext<ServiceRegistry>(defaultRegistry);

/** Lets tests (and later Track A) supply a registry without touching components. */
export function ServicesProvider({ value, children }: { value: ServiceRegistry; children: ReactNode }) {
  return createElement(ServicesContext.Provider, { value }, children);
}

function resolve<K extends ServiceKey>(reg: ServiceRegistry, key: K): FnOf<K> | undefined {
  const [group, method] = key.split(".") as [keyof ServiceRegistry, string];
  const impl = reg[group] as Record<string, unknown> | undefined;
  const fn = impl?.[method];
  return typeof fn === "function" ? ((fn as (...a: unknown[]) => unknown).bind(impl) as FnOf<K>) : undefined;
}

export function useServiceAvailability(key: ServiceKey) {
  const reg = useContext(ServicesContext);
  return { available: resolve(reg, key) !== undefined, need: SERVICE_NEEDS[key], key };
}

/**
 * Read from a service. Returns "unavailable" synchronously when Track A has not registered the
 * method, so the UI never flashes a spinner for something that cannot load. Pass `null` args to
 * wait for an input (for example the active facility).
 */
export function useServiceQuery<K extends ServiceKey>(key: K, args: ArgsOf<K> | null, waitingReason = "Choose a facility first."): QueryState<ResultOf<K>> {
  const reg = useContext(ServicesContext);
  // Stable per registry and key, so re-renders don't cancel an in-flight request.
  const fn = useMemo(() => resolve(reg, key), [reg, key]);
  const argKey = args === null ? null : JSON.stringify(args);
  const [result, setResult] = useState<{ argKey: string; state: QueryState<ResultOf<K>> } | null>(null);

  useEffect(() => {
    if (!fn || argKey === null) return;
    let live = true;
    (fn as (...a: unknown[]) => Promise<ResultOf<K>>)(...(JSON.parse(argKey) as unknown[]))
      .then((data) => live && setResult({ argKey, state: { status: "ok", data } }))
      .catch((e: unknown) => live && setResult({ argKey, state: { status: "error", key, message: e instanceof Error ? e.message : String(e) } }));
    return () => {
      live = false;
    };
  }, [fn, argKey, key]);

  if (!fn) return { status: "unavailable", key, need: SERVICE_NEEDS[key] };
  if (argKey === null) return { status: "waiting", reason: waitingReason };
  if (!result || result.argKey !== argKey) return { status: "loading" };
  return result.state;
}

/** Call a command (preview or record). `run` is undefined while the method is unavailable. */
export function useServiceAction<K extends ServiceKey>(key: K) {
  const reg = useContext(ServicesContext);
  const fn = useMemo(() => resolve(reg, key), [reg, key]);
  return { run: fn, available: fn !== undefined, need: SERVICE_NEEDS[key], key };
}
