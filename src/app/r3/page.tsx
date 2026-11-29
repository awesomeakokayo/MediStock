import type { Metadata } from "next";
import { Suspense } from "react";
import { Gallery } from "@/features/r3/components/gallery";

export const metadata: Metadata = { title: "Round 3 design gallery" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Gallery />
    </Suspense>
  );
}
