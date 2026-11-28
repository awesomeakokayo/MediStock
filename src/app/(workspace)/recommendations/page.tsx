import type { Metadata } from "next";
import { Suspense } from "react";
import { RecommendationsView } from "@/features/shell-pages/components/later-slice-views";

export const metadata: Metadata = { title: "Recommendations" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RecommendationsView />
    </Suspense>
  );
}
