import type { Metadata } from "next";
import { StudyPage } from "@/features/r3/components/study-page";

export const metadata: Metadata = { title: "Product detail" };

export default function Page() {
  return <StudyPage page="product" />;
}
