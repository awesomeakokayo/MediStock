import type { Metadata } from "next";
import { StudyPage } from "@/features/r3/components/study-page";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return <StudyPage page="analytics" />;
}
