import type { Metadata } from "next";
import { Suspense } from "react";
import { OverviewView } from "@/features/dashboard/components/overview-view";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OverviewView />
    </Suspense>
  );
}
