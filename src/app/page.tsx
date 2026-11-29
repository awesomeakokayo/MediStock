import type { Metadata } from "next";
import { Suspense } from "react";
import { StockBookHome } from "@/features/r3/components/ledger/home";
import { stockBookFontVars } from "./study-fonts";

export const metadata: Metadata = {
  title: { absolute: "medistock · Stock Book" },
  description: "medistock helps healthcare supply teams track what arrives, where it goes and what gets used, so they can spot shortages and expiry risks earlier. Synthetic demo data.",
  openGraph: {
    siteName: "medistock",
    title: "medistock · Stock Book",
    description: "Know what’s in stock and where it went. A synthetic demo hospital, operational records only.",
    images: [{ url: "/video-hero/Website_hero_loop_for_MediStock_9df62144_1080p-poster.jpg", width: 1600, height: 706, alt: "A shelf filled with glove boxes" }],
  },
};

/** Public entry point: the Stock Book landing (selected Round 3 direction). */
export default function HomePage() {
  return (
    <div className={stockBookFontVars}>
      <Suspense fallback={null}>
        <StockBookHome />
      </Suspense>
    </div>
  );
}
