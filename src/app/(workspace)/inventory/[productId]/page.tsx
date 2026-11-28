import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetailView } from "@/features/inventory/components/product-detail-view";

export const metadata: Metadata = { title: "Product" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProductDetailView />
    </Suspense>
  );
}
