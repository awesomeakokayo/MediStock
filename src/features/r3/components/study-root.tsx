"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Accessibility, ChevronUp, LayoutGrid, Layers } from "lucide-react";
import { FacilityProvider } from "@/components/layout/facility-context";
import { RecordProvider } from "@/components/record/record-context";
import { studyRegistry, type StudyTheme } from "@/components/service-gateway/design-study-registry";
import { ServicesProvider } from "@/components/service-gateway/use-service";
import { THEME_VIEWS } from "./themes";
import { baselineHref, pageFromPath, studyHref, THEMES } from "./shared/theme-meta";

/**
 * Root of one study theme: its own registry (isolated IndexedDB session), the shared facility
 * and Record providers, and the theme's persistent shell. `?motion=reduce` forces reduced motion
 * for testing; `?embed=1` hides the study switcher (used by the gallery viewer and screenshots).
 */
export function StudyRoot({ theme, children }: { theme: StudyTheme; children: ReactNode }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const embed = sp.get("embed") === "1";
  const fromUrl = sp.get("motion");
  const stored = useSyncExternalStore(subscribeNothing, readStoredMotion, () => null);
  const [override, setOverride] = useState<string | null>(null);
  const motion = override ?? fromUrl ?? stored;
  const setMotion = (m: string) => { try { sessionStorage.setItem("r3.motion", m); } catch {} setOverride(m); };
  // Remember ?motion= for later pages in this tab (writes to storage only; no state update).
  useEffect(() => { try { if (fromUrl) sessionStorage.setItem("r3.motion", fromUrl); } catch {} }, [fromUrl]);
  const isLanding = pathname === `/r3/${theme}` || pathname === `/r3/${theme}/`;
  const { Shell } = THEME_VIEWS[theme];
  return (
    <div data-r3={theme} data-motion={motion === "reduce" ? "reduce" : undefined} className="min-h-dvh overflow-x-clip">
      <ServicesProvider value={studyRegistry(theme)}>
        <FacilityProvider>
          <RecordProvider>
            {isLanding ? children : <Shell>{children}</Shell>}
            {!embed && <StudySwitcher theme={theme} pathname={pathname} reduced={motion === "reduce"} onMotion={setMotion} />}
          </RecordProvider>
        </FacilityProvider>
      </ServicesProvider>
    </div>
  );
}

const subscribeNothing = () => () => {};
function readStoredMotion() { try { return sessionStorage.getItem("r3.motion"); } catch { return null; } }

/** Floating study switcher: jump to the same page in another theme or the baseline app. */
function StudySwitcher({ theme, pathname, reduced, onMotion }: { theme: StudyTheme; pathname: string; reduced: boolean; onMotion: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const { page, productId } = pageFromPath(pathname);
  const name = THEMES.find((t) => t.slug === theme)?.name;
  return (
    <div data-r3="gallery" className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-3 z-[70] bg-transparent font-[var(--t-font-ui)] text-t-ink sm:bottom-4">
      {open && (
        <div id="r3-switcher" className="t-anim-pop mb-2 w-60 rounded-t-lg border border-t-line bg-t-surface p-2 shadow-t">
          <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Same page in</p>
          <ul>
            <li><a href={baselineHref(page, productId)} className="flex min-h-10 items-center rounded-t px-2 text-sm hover:bg-t-surface-2">Baseline (current app)</a></li>
            {THEMES.map((t) => (
              <li key={t.slug}><Link href={studyHref(t.slug, page, productId)} aria-current={t.slug === theme ? "page" : undefined} className="flex min-h-10 items-center justify-between rounded-t px-2 text-sm hover:bg-t-surface-2 aria-[current=page]:font-semibold" onClick={() => setOpen(false)}>{t.name}<span className="text-xs text-t-ink-2">{t.axis}</span></Link></li>
            ))}
          </ul>
          <div className="mt-1 grid gap-1 border-t border-t-line pt-2">
            <button type="button" aria-pressed={reduced} onClick={() => onMotion(reduced ? "full" : "reduce")} className="flex min-h-10 items-center gap-2 rounded-t px-2 text-left text-sm hover:bg-t-surface-2"><Accessibility aria-hidden className="size-4" />Reduced motion: {reduced ? "on" : "off"}</button>
            <Link href={`/r3?view=${theme}&page=${page}`} className="flex min-h-10 items-center gap-2 rounded-t px-2 text-sm hover:bg-t-surface-2"><LayoutGrid aria-hidden className="size-4" />Open gallery</Link>
          </div>
        </div>
      )}
      <button type="button" aria-expanded={open} aria-controls="r3-switcher" onClick={() => setOpen((v) => !v)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-t-line bg-t-surface px-3 text-xs font-semibold shadow-t">
        <Layers aria-hidden className="size-4" /> Round 3 · {name}<ChevronUp aria-hidden className={`size-3.5 transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
    </div>
  );
}
