import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/features/inventory/components/inventory-view";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <InventoryView />
    </Suspense>
  );
}
