import type { Metadata } from "next";
import { Suspense } from "react";
import { EquipmentView } from "@/features/shell-pages/components/later-slice-views";

export const metadata: Metadata = { title: "Equipment" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <EquipmentView />
    </Suspense>
  );
}
