import type { Metadata } from "next";
import { Suspense } from "react";
import { NetworkView } from "@/features/shell-pages/components/later-slice-views";

export const metadata: Metadata = { title: "Resource network" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NetworkView />
    </Suspense>
  );
}
