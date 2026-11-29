"use client";

/**
 * medistock public landing, Stock Book design (Round 3, selected direction). Book-cover typography, ruled paper and ink.
 * Media live in public/: the hero loop is a cropped, muted web encode of
 * video-hero/Website_hero_loop_for_MediStock_9df62144_1080p.mp4 (letterbox removed, audio stripped),
 * with a poster frame for phones, reduced motion and failed playback.
 *
 * The "Follow one item" ledger reads the Stock Book demo session (synthetic Northgate Community
 * Hospital) through the typed services and previews each movement with movements.previewMovement.
 * It never records anything.
 */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, BookOpen, ExternalLink, Pause, Play, ShieldCheck } from "lucide-react";
import { useFacility } from "@/components/layout/facility-context";
import type { RecordCommand, RecordKind } from "@/components/service-gateway/contract";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { commandFromAction, fmtDay, ok, useReducedMotion } from "../shared/hooks";
import { KIND_COLOR, KIND_ICON } from "../shared/primitives";

const MEDIA = {
  video: "/video-hero/Website_hero_loop_for_MediStock_9df62144_1080p-web.mp4",
  poster: "/video-hero/Website_hero_loop_for_MediStock_9df62144_1080p-poster.jpg",
  cart: "/stock-book/Hospital supply cart in transit-3.png",
  carton: "/stock-book/Glove carton and inventory notebook.png",
  notebook: "/stock-book/Stockroom supplies beside an open notebook-1.png",
  workbench: "/stock-book/Stockroom Workbench with Gloves and Gauze-2.png",
  dayBook: "/stock-book/captures/stock-book-day-book.png",
  whereItWent: "/stock-book/captures/stock-book-where-it-went.png",
  stockCard: "/stock-book/captures/stock-book-stock-card.png",
};
const ANALYSIS_URL = "https://github.com/awesomeakokayo/MediStock/tree/main/analysis";
const RULED = "bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,var(--t-grid)_31px,var(--t-grid)_32px)]";
const PAPER_ON_INK = "focus-visible:outline-[var(--t-surface)]";

/* ---------- Hero video: muted loop, pause control, poster fallback ---------- */

function HeroVideo({ onState }: { onState: (s: "video" | "poster") => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<"pending" | "video" | "poster">("pending");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // Phones and reduced-motion users get the still poster; the clip is never downloaded.
    const small = window.matchMedia("(max-width: 639px)").matches;
    const next = reduce || small ? "poster" : "video";
    const id = requestAnimationFrame(() => { setMode(next); onState(next); });
    return () => cancelAnimationFrame(id);
  }, [reduce, onState]);

  useEffect(() => {
    const v = ref.current;
    if (mode !== "video" || !v) return;
    v.muted = true;
    v.play().catch(() => { setMode("poster"); onState("poster"); });
  }, [mode, onState]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { void v.play(); setPaused(false); } else { v.pause(); setPaused(true); }
  };

  return (
    <>
      {/* The poster is always painted first, so text is readable before and without the video. */}
      <Image src={MEDIA.poster} alt="" aria-hidden fill priority sizes="100vw" className="object-cover object-[70%_center]" />
      {mode === "video" && (
        <video ref={ref} className="absolute inset-0 size-full object-cover object-[70%_center]" src={MEDIA.video} poster={MEDIA.poster}
          muted loop playsInline autoPlay preload="auto" aria-hidden="true" onError={() => { setMode("poster"); onState("poster"); }} />
      )}
      {mode === "video" && (
        <button type="button" onClick={toggle} aria-label={paused ? "Play background video" : "Pause background video"}
          className={`absolute bottom-4 right-4 z-20 inline-flex min-h-11 items-center gap-2 rounded-t border border-t-surface/60 bg-t-ink/70 px-3 text-sm font-semibold text-t-surface backdrop-blur hover:bg-t-ink/90 sm:bottom-6 sm:right-6 ${PAPER_ON_INK}`}>
          {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}{paused ? "Play" : "Pause"}
        </button>
      )}
    </>
  );
}

/* ---------- Follow one item: read-only ledger driven by the preview service ---------- */

type Step = "RECEIPT" | "ISSUE" | "CONSUMPTION";
const PRODUCT = "gloves";
const STEP_LABEL: Record<Step, string> = { RECEIPT: "Received", ISSUE: "Moved", CONSUMPTION: "Used" };
const NOTES: Record<Step, string> = {
  RECEIPT: "A receipt is the only step that raises the hospital total, and only once the boxes arrive and are counted in. Until then the delivery is a plan: it changes the forecast, not the stock.",
  ISSUE: "A move changes where the gloves are, not how many the hospital has, so the run-out date stays where it was.",
  CONSUMPTION: "Only recorded use counts as consumption. Moving stock to a ward is not proof it was used.",
};

/**
 * Every quantity and balance here comes from the typed services Stock Book uses: the suggested
 * actions (receive, move), the latest recorded use, the product's balances by location, and
 * movements.previewMovement for before/after. Previews only: nothing is ever recorded.
 */
function useLedgerExample() {
  const { facilityId, clock } = useFacility();
  const today = clock.status === "ok" ? clock.data.demoToday : null;
  const detail = useServiceQuery("inventory.getProductDetail", facilityId ? [facilityId, PRODUCT] : null);
  const actions = useServiceQuery("overview.listSuggestedActions", facilityId ? [facilityId, PRODUCT] : null);
  const lastUse = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { productId: PRODUCT, types: ["CONSUMPTION"], limit: 1 }] : null);
  const d = ok(detail);
  const unit = d?.product.unitOfMeasure ?? "";
  const list = ok(actions) ?? [];
  const receive = list.find((a) => a.kind === "RECEIPT") ?? null;
  const move = list.find((a) => a.kind === "ISSUE") ?? null;
  const use = ok(lastUse)?.[0] ?? null;
  const fid = facilityId ?? "";
  const day = today ?? "";
  const ready = !!(facilityId && today && d);
  const planned: RecordCommand | null = ready && receive ? { ...commandFromAction(receive, fid, unit, day), transactionId: "landing-receive-planned" } : null;
  // The same delivery once it has arrived and been counted in on the demo day.
  const arrived: RecordCommand | null = planned ? { ...planned, transactionId: "landing-receive-arrived", occurredAt: day } : null;
  const moved: RecordCommand | null = ready && move ? { ...commandFromAction(move, fid, unit, day), transactionId: "landing-move" } : null;
  const used: RecordCommand | null = ready && use ? { kind: "CONSUMPTION", transactionId: "landing-use", facilityId: fid, productId: PRODUCT, quantity: use.quantity, unitOfMeasure: unit, occurredAt: day, locationId: use.locationId } : null;
  const pPlanned = useServiceQuery("movements.previewMovement", planned ? [planned] : null, "Loading");
  const pArrived = useServiceQuery("movements.previewMovement", arrived ? [arrived] : null, "Loading");
  const pMoved = useServiceQuery("movements.previewMovement", moved ? [moved] : null, "Loading");
  const pUsed = useServiceQuery("movements.previewMovement", used ? [used] : null, "Loading");
  return {
    detail: d, unit, today, receive,
    cmds: { planned, arrived, moved, used },
    previews: { planned: ok(pPlanned), arrived: ok(pArrived), moved: ok(pMoved), used: ok(pUsed) },
  };
}

function locationOf(cmd: RecordCommand, role: "from" | "to") {
  if (cmd.kind === "ISSUE" || cmd.kind === "RETURN") return role === "from" ? cmd.sourceLocationId : cmd.destinationLocationId;
  return cmd.locationId;
}

function FollowOneItem() {
  const ex = useLedgerExample();
  const [step, setStep] = useState<Step>("ISSUE");
  const [arrival, setArrival] = useState<"planned" | "arrived">("planned");
  const order: Step[] = ["RECEIPT", "ISSUE", "CONSUMPTION"];
  const key = step === "RECEIPT" ? arrival : step === "ISSUE" ? "moved" : "used";
  const pv = ex.previews[key];
  const cmd = ex.cmds[key];
  const isPlan = step === "RECEIPT" && arrival === "planned";
  // The service rejects a movement it cannot apply (e.g. more than is usable there): nothing changes.
  const rejected = !!pv && !pv.valid;
  const frozen = isPlan || rejected;
  const d = ex.detail;
  const rows = (d?.locations ?? []).map((l) => {
    const hit = pv?.locations.find((x) => x.locationId === l.locationId);
    const before = hit?.usableBefore ?? l.usableQuantity;
    // A planned delivery is not stock yet: balances stay as they are until it arrives.
    const after = frozen ? before : hit?.usableAfter ?? before;
    return { id: l.locationId, name: l.locationName, before, after };
  });
  const nameOf = (id: string) => rows.find((r) => r.id === id)?.name ?? id;
  const totalBefore = pv?.facilityUsableBefore ?? d?.usableQuantity ?? 0;
  const totalAfter = frozen ? totalBefore : pv?.facilityUsableAfter ?? totalBefore;
  const changes = rows.filter((r) => r.after !== r.before).map((r) => `${r.name} ${r.after > r.before ? "+" : "−"}${Math.abs(r.after - r.before)}`);
  const forecast = pv?.impacts.find((m) => m.label === "Runs out");
  const plannedDay = ex.receive?.prefill.occurredAt;
  let line = "", inOut = "";
  if (cmd && d) {
    if (cmd.kind === "RECEIPT") {
      line = `${cmd.quantity} ${ex.unit} ${isPlan ? "due into" : "counted into"} ${nameOf(cmd.locationId)}${isPlan && plannedDay ? ` on ${fmtDay(plannedDay, { weekday: true })}` : ""}`;
      inOut = isPlan ? "plan" : `+${cmd.quantity}`;
    } else if (cmd.kind === "ISSUE") {
      line = `${cmd.quantity} ${ex.unit} moved from ${nameOf(locationOf(cmd, "from"))} to ${nameOf(locationOf(cmd, "to"))}`;
      inOut = "moved";
    } else {
      line = `${cmd.quantity} ${ex.unit} recorded as used in ${nameOf(locationOf(cmd, "from"))}`;
      inOut = `−${cmd.quantity}`;
    }
  }
  const ledgerDate = cmd ? fmtDay(isPlan && plannedDay ? plannedDay : cmd.occurredAt) : "";
  const loading = !d || !pv;

  return (
    <div className={`border border-t-line-strong bg-t-surface p-5 shadow-t sm:p-7 ${RULED}`} data-ledger-example={key}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-t-ink-2">Stock card · {d?.product.localCode ?? "…"}</p>
        <p className="text-[12px] italic text-t-ink-2">{d ? `${d.product.name} · ${ex.unit}` : "Reading the stock book…"}{ex.today ? ` · ${fmtDay(ex.today, { weekday: true })}` : ""}</p>
      </div>
      <div role="radiogroup" aria-label="What happens to the gloves" className="mt-4 flex flex-wrap gap-x-5 gap-y-1"
        onKeyDown={(e) => {
          const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!dir) return;
          e.preventDefault();
          const n = order[(order.indexOf(step) + dir + 3) % 3];
          setStep(n);
          const group = e.currentTarget;
          requestAnimationFrame(() => (group.querySelector(`[data-step="${n}"]`) as HTMLElement | null)?.focus());
        }}>
        {order.map((k) => { const Icon = KIND_ICON[k as RecordKind]; const on = k === step; return (
          <button key={k} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-step={k} onClick={() => setStep(k)}
            className="relative inline-flex min-h-11 items-center gap-1.5 text-[15px] text-t-ink-2 aria-checked:font-semibold aria-checked:text-t-ink">
            <Icon aria-hidden className={`size-4 ${on ? KIND_COLOR[k as RecordKind] : ""}`} />{STEP_LABEL[k]}
            <span aria-hidden className={`absolute inset-x-0 bottom-1.5 h-[2px] origin-left bg-t-accent transition-transform duration-[var(--t-dur-2)] ${on ? "scale-x-100" : "scale-x-0"}`} />
          </button>
        ); })}
      </div>
      {step === "RECEIPT" && (
        <div role="radiogroup" aria-label="Has the delivery arrived?" className="mt-2 inline-flex flex-wrap border border-t-line-strong text-[14px]">
          {(["planned", "arrived"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={arrival === k} onClick={() => setArrival(k)} data-arrival={k}
              className="min-h-10 px-3 aria-checked:bg-t-ink aria-checked:text-t-surface">
              {k === "planned" ? `Due ${plannedDay ? fmtDay(plannedDay, { weekday: true }) : "later"} · still a plan` : "Arrived and counted in"}
            </button>
          ))}
        </div>
      )}

      <table className="mt-4 w-full border-y-2 border-double border-t-line-strong text-left text-[15px]" aria-live="polite" aria-busy={loading}>
        <caption className="sr-only">{d?.product.name} balances by location before and after: {line}</caption>
        <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b border-t-line"><th className="py-2 font-semibold">Location</th><th className="py-2 text-right font-semibold">Before</th><th className="py-2 text-right font-semibold">After</th></tr></thead>
        <tbody>
          {loading && <tr><td colSpan={3} className="py-6 text-center italic text-t-ink-2">Previewing with the Stock Book service…</td></tr>}
          {!loading && rows.map((r) => {
            const changed = r.after !== r.before;
            return (
              <tr key={`${key}-${r.id}`} data-location={r.id} className={`border-b border-t-line ${changed ? "t-anim-flash" : ""}`}>
                <th scope="row" className={`py-2 font-normal ${changed ? "font-semibold" : "text-t-ink-2"}`}>{r.name}</th>
                <td data-before className={`t-num py-2 text-right ${changed ? "text-t-ink-3 line-through decoration-t-accent/60" : "text-t-ink-2"}`}>{r.before}</td>
                <td data-after className="t-num py-2 text-right">{changed ? <span className="t-anim-ink inline-block font-semibold">{r.after}</span> : <span className="text-t-ink-2">{r.after}</span>}</td>
              </tr>
            );
          })}
          {!loading && (
            <tr key={`${key}-total`} data-location="TOTAL" className={`border-t-2 border-t-line-strong ${totalAfter !== totalBefore ? "t-anim-flash" : ""}`}>
              <th scope="row" className="py-2 font-semibold">Hospital total</th>
              <td data-before className={`t-num py-2 text-right font-semibold ${totalAfter !== totalBefore ? "text-t-ink-3 line-through decoration-t-accent/60" : ""}`}>{totalBefore}</td>
              <td data-after className="t-num py-2 text-right"><span className="t-anim-ink inline-block font-semibold">{totalAfter}</span>{totalAfter === totalBefore && <span className="ml-2 text-[12px] italic text-t-ink-2">unchanged</span>}</td>
            </tr>
          )}
        </tbody>
      </table>

      {!loading && (
        <>
          <div key={key} className={`t-anim-ink mt-4 grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-t-line pb-2 text-[14px] ${isPlan ? "italic text-t-plan" : ""}`}>
            <span className="t-num text-t-ink-2">{ledgerDate}</span><span>{line}</span><span className="t-num text-right font-semibold">{inOut}</span>
          </div>
          <p key={`c-${key}`} className="t-anim-fade mt-3 text-[14px]" data-change-summary>
            {rejected ? <strong className="text-t-crit-ink">The service would not accept this: {pv.problems.map((x) => x.message).join(" ")}</strong> : <>
            <strong>{isPlan ? "Stock today: no change." : changes.length ? `Change: ${changes.join(" · ")}` : "No change"}</strong>
            {!isPlan && <> · hospital {totalAfter === totalBefore ? "total unchanged" : `total ${totalAfter > totalBefore ? "+" : "−"}${Math.abs(totalAfter - totalBefore)}`}</>}
            {forecast && <> · runs out {forecast.before} → {forecast.after}</>}</>}
          </p>
          <p key={`n-${key}`} className="t-anim-fade mt-2 text-[15px] leading-relaxed text-t-ink-2">{NOTES[step]}</p>
        </>
      )}
      <p className="mt-3 text-[12px] italic text-t-ink-3">Read-only preview of the Stock Book demo data (synthetic Northgate Community Hospital). Nothing here is saved.</p>
    </div>
  );
}

/* ---------- Page ---------- */

function Kicker({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <p className={`text-[12px] font-semibold uppercase tracking-[0.18em] ${light ? "text-t-surface/80" : "text-t-accent"}`}>{children}</p>;
}

function Plate({ src, alt, caption, title, ratio = "aspect-[16/10]", priority = false, fit = "cover", full = false }: { src: string; alt: string; caption: ReactNode; title?: string; ratio?: string; priority?: boolean; fit?: "cover" | "contain"; full?: boolean }) {
  return (
    <figure className="grid gap-3">
      <div className={`relative overflow-hidden border border-t-line-strong bg-t-surface p-2 shadow-t ${ratio}`}>
        <div className="relative size-full overflow-hidden"><Image src={src} alt={alt} fill sizes="(min-width: 1024px) 33vw, 100vw" className={fit === "contain" ? "object-contain object-center" : "object-cover object-center"} priority={priority} /></div>
      </div>
      <figcaption className="text-[15px] leading-relaxed text-t-ink-2">{title && <span className="t-display mb-0.5 block text-xl font-semibold text-t-ink">{title}</span>}{caption}{full && <a href={src} target="_blank" rel="noreferrer" className="mt-1 flex min-h-10 w-fit items-center gap-1 text-[14px] font-semibold text-t-ink underline decoration-t-line-strong underline-offset-4 hover:text-t-accent">View full capture<span className="sr-only"> of the {title} (opens in a new tab)</span></a>}</figcaption>
    </figure>
  );
}

/** The working Stock Book Day Book; every "Open demo" link goes here. */
export const STOCK_BOOK_DEMO = "/r3/ledger/overview";

export function LedgerLanding() {
  const demo = STOCK_BOOK_DEMO;
  const [heroMode, setHeroMode] = useState<"video" | "poster">("poster");
  return (
    <div className="bg-t-bg text-t-ink" data-hero={heroMode}>
      {/* 1. Hero */}
      <header className="relative isolate flex min-h-[86svh] flex-col overflow-hidden bg-t-ink text-t-surface sm:min-h-[min(88svh,860px)]">
        <HeroVideo onState={setHeroMode} />
        <div aria-hidden className="absolute inset-0 -z-0 bg-[linear-gradient(to_top,color-mix(in_oklab,var(--t-ink)_94%,transparent)_0%,color-mix(in_oklab,var(--t-ink)_78%,transparent)_50%,color-mix(in_oklab,var(--t-ink)_35%,transparent)_100%)] sm:bg-[linear-gradient(to_top,color-mix(in_oklab,var(--t-ink)_94%,transparent)_0%,color-mix(in_oklab,var(--t-ink)_84%,transparent)_45%,color-mix(in_oklab,var(--t-ink)_70%,transparent)_70%,color-mix(in_oklab,var(--t-ink)_30%,transparent)_100%)] lg:bg-[linear-gradient(90deg,color-mix(in_oklab,var(--t-ink)_93%,transparent)_0%,color-mix(in_oklab,var(--t-ink)_86%,transparent)_42%,color-mix(in_oklab,var(--t-ink)_45%,transparent)_62%,transparent_80%)]" />
        <nav aria-label="Stock Book" className="relative z-10 mx-auto flex w-full max-w-6xl items-center gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className={`flex items-baseline gap-2 ${PAPER_ON_INK}`}><BookOpen aria-hidden className="size-5 self-center" /><span className="t-display text-xl font-semibold tracking-tight">medistock</span><span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-t-surface/75">Stock Book</span><span className="sr-only">, home</span></Link>
          <ul className="ml-auto hidden items-center gap-6 text-[14px] text-t-surface/85 md:flex">
            <li><a href="#how-it-works" className={`inline-flex min-h-10 items-center hover:text-t-surface ${PAPER_ON_INK}`}>How it works</a></li>
            <li><a href="#product" className={`inline-flex min-h-10 items-center hover:text-t-surface ${PAPER_ON_INK}`}>The product</a></li>
            <li><a href="#project" className={`inline-flex min-h-10 items-center hover:text-t-surface ${PAPER_ON_INK}`}>The project</a></li>
          </ul>
          <Link href={demo} className={`ml-auto inline-flex min-h-10 items-center gap-1 border border-t-surface/60 px-3 text-[14px] font-semibold hover:bg-t-surface hover:text-t-ink md:ml-0 ${PAPER_ON_INK}`}>Open demo</Link>
        </nav>
        <div className="relative z-10 mx-auto mt-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pb-20 pt-10 sm:justify-center sm:px-8 sm:pb-24">
          <div className="max-w-[34rem]">
            <Kicker light>medistock · Stock Book</Kicker>
            <h1 className="t-display mt-3 text-[clamp(2.6rem,6.4vw,5rem)] font-semibold leading-[0.98] tracking-tight [text-wrap:balance] [text-shadow:0_1px_18px_color-mix(in_oklab,var(--t-ink)_60%,transparent)]">Know what’s in stock and where it went.</h1>
            <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-t-surface/90 sm:text-lg">medistock helps healthcare supply teams track what arrives, where it goes, and what gets used, so they can spot shortages and expiry risks earlier.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={demo} data-cta="primary" className={`inline-flex min-h-12 items-center gap-2 bg-t-surface px-5 text-[15px] font-semibold text-t-ink shadow-t hover:bg-t-accent-tint ${PAPER_ON_INK}`}>Open Stock Book demo <ArrowRight aria-hidden className="size-4" /></Link>
              <a href="#how-it-works" data-cta="secondary" className={`inline-flex min-h-12 items-center gap-2 border-b border-t-surface/70 px-1 text-[15px] font-semibold text-t-surface hover:border-t-surface ${PAPER_ON_INK}`}>See how it works <ArrowDown aria-hidden className="size-4" /></a>
            </div>
            <p className="mt-6 text-[12px] text-t-surface/75">Synthetic demo hospital · operational records only · no sign-in</p>
          </div>
        </div>
      </header>

      {/* 2. Follow one item */}
      <section id="how-it-works" aria-labelledby="follow-h" className="scroll-mt-4 border-b-2 border-double border-t-line-strong">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:py-24">
          <div className="grid gap-6">
            <div>
              <Kicker>How it works</Kicker>
              <h2 id="follow-h" className="t-display mt-2 text-[clamp(2rem,4.2vw,3rem)] font-semibold leading-[1.05] tracking-tight">Follow one item through the book.</h2>
              <p className="mt-3 max-w-[48ch] text-[17px] leading-relaxed text-t-ink-2">Follow exam gloves at the synthetic Northgate Community Hospital. Pick what happens next and watch which lines of the book change. The figures come straight from the demo data and preview service that Stock Book uses.</p>
            </div>
            <Plate src={MEDIA.cart} alt="A supply cart loaded with glove boxes and gauze packs being wheeled out of a stockroom into a hospital corridor." caption="An internal move: stock leaves the store and arrives on a ward. The hospital total stays the same." ratio="aspect-[3/2]" />
          </div>
          <FollowOneItem />
        </div>
      </section>

      {/* 3. Show the product */}
      <section id="product" aria-labelledby="product-h" className="scroll-mt-4">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <div className="grid gap-6 border-b border-t-line-strong pb-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <Kicker>The product</Kicker>
              <h2 id="product-h" className="t-display mt-2 text-[clamp(2rem,4.2vw,3rem)] font-semibold leading-[1.05] tracking-tight">Three pages, three decisions.</h2>
              <p className="mt-3 max-w-[52ch] text-[17px] leading-relaxed text-t-ink-2">These are real captures from the Stock Book demo, showing the same synthetic hospital you can open below.</p>
            </div>
            <div className="relative hidden aspect-[3/2] overflow-hidden border border-t-line-strong lg:block">
              <Image src={MEDIA.carton} alt="Hands holding a glove carton above an open ruled notebook on a stockroom counter." fill sizes="40vw" className="object-cover" />
            </div>
          </div>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            <Plate src={MEDIA.dayBook} title="Day Book" alt="Stock Book Day Book: a calendar of projected glove balances, with 4 to 6 December struck through as nil and PO-1182 arriving on the 7th."
              fit="contain" full caption="When do we run short? Gloves read nil from Fri 4 Dec, three days before PO-1182 arrives, so bring part of the order forward." />
            <Plate src={MEDIA.whereItWent} title="Where it went" alt="Stock Book Where it went table listing received, moved in, used, on hand and days left for each room."
              fit="contain" full caption="Where should stock go next? The Emergency Dept used 56 boxes and has 8 left, about two days, while Central Store holds 12." />
            <Plate src={MEDIA.stockCard} title="Stock card" alt="Stock Book stock card listing dated receipts, issues and recorded use with the facility balance at the end of each day."
              fit="contain" full caption="Can we trust the count? Every receipt, move and recorded use is dated, with who recorded it and the hospital balance at the end of that day." />
          </div>
        </div>
      </section>

      {/* 4. The project */}
      <section id="project" aria-labelledby="project-h" className="scroll-mt-4 border-t-2 border-double border-t-line-strong bg-t-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1fr] lg:items-center lg:py-20">
          <div>
            <Kicker>The project</Kicker>
            <h2 id="project-h" className="t-display mt-2 text-[clamp(1.8rem,3.6vw,2.6rem)] font-semibold leading-[1.08] tracking-tight">The challenge data shows the strain, not the stockroom.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-t-ink-2">Our analysis of the synthetic challenge dataset (32 countries, 212 regions, 2018–2024) found services still below their pre-pandemic baselines. It also found a gap: the data has no inventory, procurement or wastage fields at all. Nothing in it says what a facility holds, where it went or what was used.</p>
            <p className="mt-3 text-[17px] leading-relaxed text-t-ink-2">medistock fills that layer with facility-level stock records. Receipts, internal moves and recorded use are kept apart, by location and batch, so shortages and expiry risk show up before they become a problem.</p>
            <ul className="mt-5 grid gap-1.5 text-[15px]">
              <li className="flex items-baseline gap-2"><span>ED performance gap, 2024 median</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num font-semibold">−9.4 pts</span></li>
              <li className="flex items-baseline gap-2"><span>Elective waiting times vs baseline</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num font-semibold">+31%</span></li>
              <li className="flex items-baseline gap-2"><span>Facility inventory fields in the data</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num font-semibold">none</span></li>
            </ul>
            <p className="mt-3 text-[12px] italic text-t-ink-3">All figures are synthetic challenge-dataset findings. They are not medistock outcomes and do not measure stockouts or wastage.</p>
            <a href={ANALYSIS_URL} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-1.5 border-b border-t-ink font-semibold hover:text-t-accent">Read the synthetic challenge analysis <ExternalLink aria-hidden className="size-4" /><span className="sr-only">(opens in a new tab)</span></a>
          </div>
          <div className="relative aspect-[3/2] overflow-hidden border border-t-line-strong">
            <Image src={MEDIA.notebook} alt="An open ruled notebook and pen beside a glove box and gauze packs on a stockroom table." fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {/* Closing */}
      <section aria-labelledby="close-h" className="relative isolate overflow-hidden bg-t-ink text-t-surface">
        <Image src={MEDIA.workbench} alt="" aria-hidden fill sizes="100vw" className="-z-10 object-cover object-[75%_center] opacity-70" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,color-mix(in_oklab,var(--t-ink)_92%,transparent)_0%,color-mix(in_oklab,var(--t-ink)_70%,transparent)_50%,transparent_85%)]" />
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
          <h2 id="close-h" className="t-display max-w-[16ch] text-[clamp(2rem,4.6vw,3.4rem)] font-semibold leading-[1.02] tracking-tight">Open the book on a synthetic hospital.</h2>
          <p className="mt-4 max-w-[44ch] text-[17px] text-t-surface/90">Read the Day Book, open a stock card and record a movement. Everything stays in your browser.</p>
          <Link href={demo} data-cta="closing" className={`mt-7 inline-flex min-h-12 items-center gap-2 bg-t-surface px-5 text-[15px] font-semibold text-t-ink hover:bg-t-accent-tint ${PAPER_ON_INK}`}>Open Stock Book demo <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
      </section>

      <footer className="border-t border-t-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-[13px] text-t-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="t-display text-lg font-semibold text-t-ink">medistock <span className="font-sans text-[11px] uppercase tracking-[0.16em] text-t-ink-2">Stock Book</span></span>
          <span className="flex items-start gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />A synthetic demo. Operational planning only, with no clinical records and no sign-in.</span>
        </div>
      </footer>
    </div>
  );
}
