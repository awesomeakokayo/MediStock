import type { Metadata } from "next";
import { Suspense } from "react";
import { MovementsView } from "@/features/shell-pages/components/later-slice-views";

export const metadata: Metadata = { title: "Stock movements" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MovementsView />
    </Suspense>
  );
}
