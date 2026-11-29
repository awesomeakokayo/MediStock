import type { Metadata } from "next";
import { StudyPage } from "@/features/r3/components/study-page";

export const metadata: Metadata = { title: "Recommendations" };

export default function Page() {
  return <StudyPage page="recommendations" />;
}
