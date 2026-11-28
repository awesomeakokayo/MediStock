import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsView } from "@/features/shell-pages/components/later-slice-views";

export const metadata: Metadata = { title: "Settings / Data" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SettingsView />
    </Suspense>
  );
}
