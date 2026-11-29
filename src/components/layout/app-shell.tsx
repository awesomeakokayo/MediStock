"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Ellipsis, FlaskConical, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Drawer } from "@/components/ui/drawer";
import { RecordDrawerController } from "@/components/record/record-drawer";
import { RecordProvider, useRecord } from "@/components/record/record-context";
import { FacilityProvider } from "./facility-context";
import { FacilitySelector } from "./facility-selector";
import { NAV_ITEMS, isActive, type NavItem } from "./nav-items";
import { usingPreviewData } from "@/components/service-gateway/registry";
import { useLocalPref } from "./use-local-pref";

/**
 * App shell. Structure comes from the Floor study: ink chrome around light working surfaces, a
 * stage in the middle and context that slides in from the right (the Record drawer). Navigation
 * follows PRD 10.8: sidebar >= 1024px, icon rail 640-1023px, bottom tab bar on phones.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <FacilityProvider>
      <RecordProvider>
        <ShellFrame>{children}</ShellFrame>
        <Suspense fallback={null}>
          <RecordDrawerController />
        </Suspense>
      </RecordProvider>
    </FacilityProvider>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useLocalPref("medistock.sidebar", "open");
  const isCollapsed = collapsed === "collapsed";
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-[60] rounded-sm bg-surface px-3 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <Sidebar collapsed={isCollapsed} onToggle={() => setCollapsed(isCollapsed ? "open" : "collapsed")} />
      <Rail />
      <div className={`sm:pl-(--cg-sidebar-w-collapsed) ${isCollapsed ? "lg:pl-(--cg-sidebar-w-collapsed)" : "lg:pl-(--cg-sidebar-w)"} transition-[padding] duration-200`}>
        <TopBar />
        <div className="sticky top-(--cg-topbar-h-mobile) z-30 flex h-(--cg-demo-strip-h) items-center justify-center gap-1.5 bg-demo-bg px-4 text-xs font-semibold text-demo-text sm:hidden" role="note">
          <FlaskConical aria-hidden className="size-3.5" />
          {usingPreviewData ? "Preview data from the design study, nothing is saved" : "Demo data, stored in this browser only"}
        </div>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 pb-[calc(var(--cg-tabbar-h)+env(safe-area-inset-bottom)+2rem)] pt-5 outline-none sm:px-6 sm:pb-12 sm:pt-6 lg:px-8 lg:pt-8">
          {children}
        </main>
      </div>
      <BottomTabs onMore={() => setMoreOpen(true)} />
      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title="More" side="bottom">
        <NavList items={NAV_ITEMS.filter((n) => !n.tab)} onNavigate={() => setMoreOpen(false)} tone="light" />
      </Drawer>
    </div>
  );
}

function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect x="3" y="3" width="26" height="26" rx="7" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M16 9v14M9 16h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className={`size-7 ${dark ? "text-marker" : "text-primary"}`} />
      <span className={`font-display text-xl font-semibold tracking-tight ${dark ? "text-sidebar-text" : "text-ink"}`}>medistock</span>
    </span>
  );
}

type NavListProps = { items: NavItem[]; collapsed?: boolean; onNavigate?: () => void; tone: "dark" | "light" };

/** usePathname() is runtime data under Cache Components; the fallback is the same nav, unhighlighted. */
function NavList(props: NavListProps) {
  return (
    <Suspense fallback={<NavListView {...props} pathname="" />}>
      <NavListWithPath {...props} />
    </Suspense>
  );
}

function NavListWithPath(props: NavListProps) {
  return <NavListView {...props} pathname={usePathname()} />;
}

function NavListView({ items, collapsed = false, onNavigate, tone, pathname }: NavListProps & { pathname: string }) {
  const groups = Array.from(new Set(items.map((i) => i.group)));
  return (
    <nav aria-label="Main">
      {groups.map((g) => (
        <div key={g} className="mb-4">
          {!collapsed && <p className={`mb-1 px-3 text-xs font-semibold ${tone === "dark" ? "text-sidebar-muted" : "text-ink-2"}`}>{g}</p>}
          <ul className="space-y-0.5">
            {items
              .filter((i) => i.group === g)
              .map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                const base = tone === "dark" ? (active ? "bg-sidebar-hover text-sidebar-text" : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text") : active ? "bg-tint text-ink" : "text-ink hover:bg-hover";
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`relative flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm font-medium ${collapsed ? "justify-center" : ""} ${base}`}
                    >
                      {active && tone === "dark" && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-marker" />}
                      <Icon aria-hidden className="size-5 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside className={`on-dark fixed inset-y-0 left-0 z-40 hidden flex-col bg-sidebar transition-[width] duration-200 lg:flex ${collapsed ? "w-(--cg-sidebar-w-collapsed)" : "w-(--cg-sidebar-w)"}`}>
      <div className={`flex h-(--cg-topbar-h) items-center ${collapsed ? "justify-center" : "px-5"}`}>
        {collapsed ? <LogoMark className="size-7 text-marker" /> : <Wordmark dark />}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavList items={NAV_ITEMS} collapsed={collapsed} tone="dark" />
      </div>
      <div className="border-t border-sidebar-hover p-3">
        <button type="button" onClick={onToggle} className={`flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-sm text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text ${collapsed ? "justify-center" : ""}`} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>
          {collapsed ? <PanelLeftOpen aria-hidden className="size-5" /> : <PanelLeftClose aria-hidden className="size-5" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}

/** Tablet: 72px icon rail; the menu button opens the labelled list as an overlay. */
function Rail() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    overlay.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <aside className="on-dark fixed inset-y-0 left-0 z-40 hidden w-(--cg-sidebar-w-collapsed) flex-col items-center bg-sidebar sm:flex lg:hidden">
        <button ref={toggle} type="button" onClick={() => setOpen(true)} aria-label="Show navigation labels" aria-expanded={open} className="mt-2 inline-flex size-12 items-center justify-center rounded-sm text-sidebar-text hover:bg-sidebar-hover">
          <Menu aria-hidden className="size-5" />
        </button>
        <div className="mt-2 w-full flex-1 overflow-y-auto px-2">
          <NavList items={NAV_ITEMS} collapsed tone="dark" />
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 hidden sm:block lg:hidden">
          <div className="absolute inset-0 bg-scrim" onClick={() => setOpen(false)} aria-hidden />
          <div ref={overlay} role="dialog" aria-label="Navigation" className="on-dark absolute inset-y-0 left-0 flex w-(--cg-sidebar-w) flex-col bg-sidebar shadow-overlay">
            <div className="flex h-(--cg-topbar-h) items-center justify-between px-4">
              <Wordmark dark />
              <button type="button" onClick={() => { setOpen(false); toggle.current?.focus(); }} aria-label="Hide navigation labels" className="inline-flex size-11 items-center justify-center rounded-sm text-sidebar-text hover:bg-sidebar-hover">
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2">
              <NavList items={NAV_ITEMS} tone="dark" onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SearchField() {
  const router = useRouter();
  return (
    <form
      role="search"
      className="relative hidden w-full max-w-sm lg:block"
      onSubmit={(e) => {
        e.preventDefault();
        const q = new FormData(e.currentTarget).get("q")?.toString().trim() ?? "";
        router.push(q ? `/inventory?q=${encodeURIComponent(q)}` : "/inventory");
      }}
    >
      <label htmlFor="global-search" className="sr-only">
        Search products
      </label>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
      <input id="global-search" name="q" type="search" placeholder="Search products, codes, categories" className="h-10 w-full rounded-sm border border-line-strong bg-surface pl-9 pr-3 text-ink placeholder:text-ink-2" />
    </form>
  );
}

function TopBar() {
  const { openRecord } = useRecord();
  return (
    <header className="sticky top-0 z-30 flex h-(--cg-topbar-h-mobile) items-center gap-2 border-b border-line bg-surface px-4 sm:h-(--cg-topbar-h) sm:gap-3 sm:px-6 lg:px-8">
      <Link href="/overview" className="shrink-0 sm:hidden" aria-label="medistock overview">
        <LogoMark className="size-7 text-primary" />
      </Link>
      <div className="min-w-0 flex-1 sm:flex-none">
        <FacilitySelector compact />
      </div>
      <div className="hidden flex-1 justify-center lg:flex">
        <SearchField />
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Link href="/inventory?focus=search" className="inline-flex size-11 items-center justify-center rounded-sm text-ink hover:bg-hover lg:hidden" aria-label="Search products">
          <Search aria-hidden className="size-5" />
        </Link>
        <Link href="/settings" className="hidden items-center gap-1.5 rounded-full bg-demo-bg px-3 py-1 text-xs font-semibold text-demo-text sm:inline-flex" title={usingPreviewData ? "Synthetic preview data from the Round 2 design study, shown until Track A's services are connected. Nothing is saved." : "Synthetic demo data. Changes stay in this browser and are not sent to a server."}>
          <FlaskConical aria-hidden className="size-3.5" />
          {usingPreviewData ? "Preview data" : "Demo data"}
        </Link>
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className="hidden min-h-10 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover sm:inline-flex" data-record-trigger>
          <Plus aria-hidden className="size-4" />
          Record
        </button>
      </div>
    </header>
  );
}

function BottomTabs({ onMore }: { onMore: () => void }) {
  return (
    <Suspense fallback={<BottomTabsView onMore={onMore} pathname="" />}>
      <BottomTabsWithPath onMore={onMore} />
    </Suspense>
  );
}

function BottomTabsWithPath({ onMore }: { onMore: () => void }) {
  return <BottomTabsView onMore={onMore} pathname={usePathname()} />;
}

function BottomTabsView({ onMore, pathname }: { onMore: () => void; pathname: string }) {
  const { openRecord } = useRecord();
  const tabs = NAV_ITEMS.filter((n) => n.tab);
  const tabLink = (item: NavItem) => {
    const active = isActive(pathname, item.href);
    const Icon = item.icon;
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold leading-tight tracking-tight ${active ? "text-primary" : "text-ink-2"}`}>
        <Icon aria-hidden className="size-5" />
        <span className="max-w-full truncate px-0.5">{item.label}</span>
      </Link>
    );
  };
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(var(--cg-tabbar-h)+env(safe-area-inset-bottom))] items-stretch border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-overlay sm:hidden">
      {tabLink(tabs[0])}
      {tabLink(tabs[1])}
      <div className="flex flex-1 items-center justify-center">
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} aria-label="Record a stock movement" className="-mt-5 inline-flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-overlay" data-record-trigger>
          <Plus aria-hidden className="size-6" />
        </button>
      </div>
      {tabLink(tabs[2])}
      <button type="button" onClick={onMore} className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-ink-2">
        <Ellipsis aria-hidden className="size-5" />
        More
      </button>
    </nav>
  );
}
