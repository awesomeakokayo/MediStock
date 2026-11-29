"use client";
import { useMediaQuery } from "@/components/layout/use-local-pref";
export { fmtDay, ok, useSearch, useStudy } from "../shared/hooks";
/** Desktop layouts use a side sheet; phones and tablets use a bottom sheet. */
export const useMediaQueryish = (q: string) => useMediaQuery(q, false);
