"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Monitor, Smartphone, Tablet } from "lucide-react";
import { baselineHref, PAGES, studyHref, THEMES, type PageKey } from "./shared/theme-meta";

const VIEWPORTS = [{ w: 1440, h: 900, icon: Monitor, label: "Desktop 1440" }, { w: 768, h: 1024, icon: Tablet, label: "Tablet 768" }, { w: 390, h: 844, icon: Smartphone, label: "Phone 390" }];

/**
 * Round 3 comparison gallery. Pick a theme (or the baseline app) and a page; switching theme keeps
 * the page. The viewer embeds the real routes, so every theme runs with its own demo session.
 */
export function Gallery() {
  const sp = useSearchParams();
  const router = useRouter();
  const view = sp.get("view") ?? "triage";
  const page = (sp.get("page") as PageKey) ?? "overview";
  const w = Number(sp.get("w") ?? 1440);
  const vp = VIEWPORTS.find((v) => v.w === w) ?? VIEWPORTS[0];
  const motion = sp.get("motion") === "reduce";
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => next.set(k, v));
    router.replace(`/r3?${next.toString()}`, { scroll: false });
  };
  const src = view === "baseline" ? baselineHref(page) : `${studyHref(view, page)}?embed=1${motion ? "&motion=reduce" : ""}`;
  const meta = THEMES.find((t) => t.slug === view);

  return (
    <div data-r3="gallery" className="min-h-dvh">
      <header className="border-b border-t-line bg-t-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-2"><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-t-ink-2">medistock design study · Round 3</p><h1 className="text-lg font-semibold">Five directions, one synthetic hospital</h1></div>
          <nav aria-label="Theme" className="flex flex-wrap gap-1">
            <button type="button" aria-pressed={view === "baseline"} onClick={() => set({ view: "baseline" })} className="min-h-10 rounded-t border border-t-line px-3 text-sm font-semibold aria-pressed:border-t-accent aria-pressed:bg-t-accent aria-pressed:text-t-accent-ink">Baseline</button>
            {THEMES.map((t) => <button key={t.slug} type="button" aria-pressed={view === t.slug} onClick={() => set({ view: t.slug })} className="min-h-10 rounded-t border border-t-line px-3 text-sm font-semibold aria-pressed:border-t-accent aria-pressed:bg-t-accent aria-pressed:text-t-accent-ink">{t.name}</button>)}
          </nav>
          <label className="flex items-center gap-2 text-sm">Page
            <select value={page} onChange={(e) => set({ page: e.target.value })} className="min-h-10 rounded-t border border-t-line-strong bg-t-surface px-2">{PAGES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select>
          </label>
          <div role="group" aria-label="Viewport" className="flex rounded-t border border-t-line">
            {VIEWPORTS.map((v) => <button key={v.w} type="button" aria-pressed={vp.w === v.w} aria-label={v.label} title={v.label} onClick={() => set({ w: String(v.w) })} className="flex min-h-10 min-w-10 items-center justify-center aria-pressed:bg-t-accent aria-pressed:text-t-accent-ink"><v.icon aria-hidden className="size-4" /></button>)}
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={motion} onChange={(e) => set({ motion: e.target.checked ? "reduce" : "full" })} />Reduced motion</label>
          <a href={src.replace("?embed=1", "").replace("&motion=reduce", "")} target="_blank" rel="noreferrer" className="ml-auto inline-flex min-h-10 items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">Open full page <ArrowUpRight aria-hidden className="size-4" /></a>
        </div>
        {meta && <p className="mx-auto max-w-[1600px] px-4 pb-3 text-sm text-t-ink-2"><strong className="text-t-ink">{meta.name}</strong> — {meta.tagline} {meta.layout} <span className="text-t-ink-3">Runway: {meta.runway} Floor: {meta.floor}</span></p>}
        {view === "baseline" && <p className="mx-auto max-w-[1600px] px-4 pb-3 text-sm text-t-ink-2"><strong className="text-t-ink">Baseline</strong> — the current app on main, unchanged, with its own browser session (medistock-local-demo).</p>}
      </header>
      <main className="overflow-x-auto px-4 py-4">
        <div className="mx-auto overflow-hidden rounded-t-lg border border-t-line bg-t-surface shadow-t" style={{ width: Math.min(vp.w, 1600), maxWidth: "100%" }}>
          <iframe key={src} title={`${view} · ${page}`} src={src} className="block w-full" style={{ height: vp.h }} />
        </div>
        <section aria-labelledby="matrix" className="mx-auto mt-8 max-w-[1600px]">
          <h2 id="matrix" className="mb-2 font-semibold">Every page in every theme</h2>
          <div className="overflow-x-auto rounded-t-lg border border-t-line bg-t-surface">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-t-ink-2"><tr className="border-b border-t-line"><th className="px-3 py-2">Page</th><th className="px-3 py-2">Baseline</th>{THEMES.map((t) => <th key={t.slug} className="px-3 py-2">{t.name}</th>)}</tr></thead>
              <tbody>
                {PAGES.map((p) => (
                  <tr key={p.key} className="border-b border-t-line">
                    <th className="px-3 py-2 font-medium">{p.label}</th>
                    <td className="px-3 py-2"><button type="button" onClick={() => set({ view: "baseline", page: p.key })} className="font-semibold underline-offset-4 hover:underline">View</button></td>
                    {THEMES.map((t) => <td key={t.slug} className="px-3 py-2"><button type="button" onClick={() => set({ view: t.slug, page: p.key })} className="font-semibold underline-offset-4 hover:underline">View</button> <Link href={studyHref(t.slug, p.key)} className="text-t-ink-2 underline-offset-4 hover:underline">open</Link></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {THEMES.map((t) => (
              <article key={t.slug} className="rounded-t-lg border border-t-line bg-t-surface p-4 text-sm">
                <h3 className="font-semibold">{t.name}</h3><p className="text-t-ink-2">{t.tagline}</p>
                <dl className="mt-2 grid gap-1 text-[13px]"><dt className="font-semibold">Layout</dt><dd className="text-t-ink-2">{t.layout}</dd><dt className="font-semibold">Type</dt><dd className="text-t-ink-2">{t.type}</dd><dt className="font-semibold">Motion</dt><dd className="text-t-ink-2">{t.motion}</dd></dl>
              </article>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-t-ink-2">All data is synthetic. Each theme runs an isolated browser-only demo session (IndexedDB medistock-r3-&lt;theme&gt;) seeded from the same Northgate scenario; the baseline uses its own session.</p>
        </section>
      </main>
    </div>
  );
}
