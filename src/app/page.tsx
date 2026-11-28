import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, ChartNoAxesCombined, ClipboardList, Network, PackageCheck, ShieldCheck, Waypoints } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

const evidence = [
  { value: "−9.4 pts", label: "ED performance gap", note: "Median 2024 gap below the pre-pandemic baseline." },
  { value: "+31%", label: "Elective waiting times", note: "Median level remained above the pre-pandemic baseline." },
  { value: "−4.8%", label: "Hospital beds per 1,000", note: "Change from 2019 to 2024." },
  { value: "+19%", label: "Health spend per person", note: "Nominal USD change over the same period." },
];

const lifecycle = [
  { n: "01", title: "Receive", detail: "Record what arrived, from whom, in which batch and where it is stored.", icon: PackageCheck },
  { n: "02", title: "Locate", detail: "See usable quantities across stores, pharmacies, labs and departments.", icon: Boxes },
  { n: "03", title: "Record use", detail: "Separate internal issues from items actually consumed or wasted.", icon: ClipboardList },
  { n: "04", title: "Plan", detail: "Use stock cover, expiry and demand signals to plan the next action.", icon: ChartNoAxesCombined },
];

export default function LandingPage() {
  return (
    <main className="min-h-dvh bg-canvas text-ink">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" className="inline-flex items-center gap-2.5" aria-label="MediStock home">
          <span className="flex size-9 items-center justify-center rounded-md bg-sidebar text-marker"><Waypoints aria-hidden className="size-5" /></span>
          <span className="font-display text-2xl font-semibold tracking-tight">MediStock</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-sm font-medium text-ink-2 md:flex">
          <a href="#why" className="hover:text-ink">Why it matters</a>
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#evidence" className="hover:text-ink">Research</a>
        </nav>
        <ButtonLink href="/overview" variant="primary" className="min-h-10 px-4">Open demo <ArrowRight aria-hidden className="size-4" /></ButtonLink>
      </header>

      <section className="relative overflow-hidden bg-sidebar text-sidebar-text">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-16 sm:px-8 sm:pb-14 sm:pt-24 lg:px-12 lg:pt-28">
          <div className="max-w-[1050px]">
            <p className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sidebar-muted"><span className="size-2 rounded-full bg-marker" /> Healthcare resource intelligence</p>
            <h1 className="max-w-[15ch] font-display text-[clamp(3.2rem,8vw,7.8rem)] font-medium leading-[0.91] tracking-[-0.055em]">
              The stockroom is part of <span className="text-marker">patient care.</span>
            </h1>
            <div className="mt-9 grid gap-6 border-t border-sidebar-hover pt-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <p className="max-w-[62ch] text-base leading-relaxed text-sidebar-muted sm:text-lg">MediStock helps healthcare teams understand what they buy, where supplies go, what gets used and what may run out or expire — before the next decision is made.</p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/overview" variant="primary" className="bg-sidebar-text text-sidebar hover:bg-marker">Explore the demo <ArrowRight aria-hidden className="size-4" /></ButtonLink>
                <a href="#how" className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-sidebar-text hover:text-marker">See the workflow <ArrowDownRight aria-hidden className="size-4" /></a>
              </div>
            </div>
          </div>

          <div className="mt-16 border-y border-sidebar-hover py-5 sm:mt-20">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-muted">
              <span>One supply. A traceable story.</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-marker" /> Operating model</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {lifecycle.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.n} className="relative min-w-0 border-l border-sidebar-hover pl-4 pr-3 py-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-marker">{step.n}</span>
                      <Icon aria-hidden className="size-5 text-sidebar-muted" />
                    </div>
                    <h2 className="mt-5 font-display text-2xl">{step.title}</h2>
                    <p className="mt-1 max-w-[28ch] text-sm leading-relaxed text-sidebar-muted">{step.detail}</p>
                    {index < lifecycle.length - 1 && <span aria-hidden className="absolute -right-2 top-1/2 z-10 hidden size-4 -translate-y-1/2 items-center justify-center rounded-full bg-sidebar text-marker lg:flex"><ArrowRight className="size-3" /></span>}
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-4 text-xs text-sidebar-muted">MediStock is an operational resource platform. It does not diagnose, prescribe or replace clinical records.</p>
        </div>
      </section>

      <section id="why" className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-12 lg:py-28">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">The problem behind the product</p>
          <h2 className="mt-4 max-w-[13ch] font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">More spending does not automatically mean better availability.</h2>
          <p className="mt-5 max-w-[48ch] text-sm leading-relaxed text-ink-2 sm:text-base">The challenge dataset points to persistent pressure on healthcare delivery. It does not contain facility inventory records. MediStock addresses that missing operational layer by capturing the supply data that macro indicators cannot show.</p>
          <p className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-demo-text"><ShieldCheck aria-hidden className="size-4" /> Synthetic challenge dataset · 32 countries · 212 regions</p>
        </div>
        <div id="evidence" className="min-w-0">
          <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
            {evidence.map((item, index) => (
              <article key={item.label} className="bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display text-4xl tracking-tight text-ink sm:text-5xl">{item.value}</p>
                  {index === 0 || index === 2 ? <ArrowDownRight aria-hidden className="size-5 text-critical-text" /> : <ArrowUpRight aria-hidden className="size-5 text-warning-text" />}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-ink">{item.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">{item.note}</p>
              </article>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-2">All figures above are synthetic challenge-dataset findings for 2018–2024. They are not MediStock customer outcomes and do not measure stockouts, wastage or emissions.</p>
        </div>
      </section>

      <section id="how" className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.75fr_1.25fr] lg:px-12 lg:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">What MediStock connects</p>
            <h2 className="mt-4 max-w-[12ch] font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">From a purchase record to a better next decision.</h2>
          </div>
          <div className="space-y-0">
            {[
              ["01", "A reliable stock record", "Capture receipts, batches, expiry dates, locations and stock movements with a traceable history."],
              ["02", "A clearer picture of use", "Keep received, issued, consumed, returned, wasted and expired quantities distinct."],
              ["03", "Earlier operational signals", "Estimate stock cover, highlight expiry exposure and show where demand is changing."],
              ["04", "A path to shared surplus", "Plan a future network where verified facilities can request eligible surplus under mutual approval."],
            ].map(([n, title, body]) => (
              <article key={n} className="grid gap-2 border-t border-line py-5 sm:grid-cols-[4rem_0.8fr_1.2fr] sm:gap-4">
                <span className="text-xs font-semibold text-primary">{n}</span>
                <h3 className="font-display text-2xl leading-tight">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-2">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="grid gap-8 rounded-md bg-primary px-6 py-8 text-on-primary sm:px-10 sm:py-12 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-on-primary/70">See the operating model</p>
            <h2 className="mt-3 max-w-[14ch] font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">Make every supply movement count.</h2>
            <p className="mt-4 max-w-[54ch] text-sm leading-relaxed text-on-primary/80">Explore the synthetic hospital scenario, inspect batch-level stock, move through the runway forecast and review the assumptions behind each planning signal.</p>
          </div>
          <ButtonLink href="/overview" variant="secondary" className="min-h-12 border-0 bg-surface text-ink hover:bg-tint">Open MediStock demo <ArrowRight aria-hidden className="size-4" /></ButtonLink>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-6 text-xs text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span className="font-display text-lg font-semibold text-ink">MediStock</span>
          <span>Healthcare resource intelligence · Synthetic demo environment</span>
          <Link href="/overview" className="font-semibold text-primary hover:underline">Enter workspace <ArrowRight aria-hidden className="ml-1 inline size-3.5" /></Link>
        </div>
      </footer>
    </main>
  );
}
