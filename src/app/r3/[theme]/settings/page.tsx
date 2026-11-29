import type { Metadata } from "next";
import { StudyPage } from "@/features/r3/components/study-page";

export const metadata: Metadata = { title: "Settings / Data" };

export default function Page() {
  return <StudyPage page="settings" />;
}
