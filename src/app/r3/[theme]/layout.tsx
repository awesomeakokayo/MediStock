import { notFound } from "next/navigation";
import { Suspense } from "react";
import { STUDY_THEMES, type StudyTheme } from "@/components/service-gateway/study-themes";
import { StudyRoot } from "@/features/r3/components/study-root";

export function generateStaticParams() {
  return STUDY_THEMES.map((theme) => ({ theme }));
}

async function ThemeGate({ params, children }: { params: Promise<{ theme: string }>; children: React.ReactNode }) {
  const { theme } = await params;
  if (!STUDY_THEMES.includes(theme as StudyTheme)) notFound();
  return <StudyRoot theme={theme as StudyTheme}>{children}</StudyRoot>;
}

export default function ThemeLayout({ children, params }: { children: React.ReactNode; params: Promise<{ theme: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <ThemeGate params={params}>{children}</ThemeGate>
    </Suspense>
  );
}
