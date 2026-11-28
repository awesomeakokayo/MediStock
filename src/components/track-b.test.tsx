/**
 * Track B checks for the shell and the first UI slice. Fixture objects below are inline test
 * props only; the app itself never renders invented stock values.
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { MovementTypeBadge, MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import { StockTable } from "@/components/data-display/stock-table";
import { parseRecordParams, recordHref } from "@/components/record/record-context";
import type { ProductStockRow, ServiceRegistry } from "@/components/service-gateway/contract";
import { SERVICE_NEEDS } from "@/components/service-gateway/needs";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { ServicesProvider, useServiceQuery } from "@/components/service-gateway/use-service";
import { Drawer } from "@/components/ui/drawer";
import { StatusBadge, STATE_BADGE } from "@/components/ui/status-badge";

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

describe("design tokens", () => {
  it("keeps raw hex colours out of Track B source (PRD Appendix A, AGENTS.md)", () => {
    const offenders = ["src/app", "src/components", "src/features"]
      .flatMap(filesUnder)
      .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith("test.tsx"))
      .filter((f) => /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, "utf8").replace(/href="#main"|"#"/g, "")));
    expect(offenders).toEqual([]);
  });
});

describe("status badge", () => {
  it("always pairs an icon with a text label", () => {
    for (const state of Object.keys(STATE_BADGE) as (keyof typeof STATE_BADGE)[]) {
      const { container, unmount } = render(<StatusBadge state={state} />);
      expect(container.querySelector("svg")).not.toBeNull();
      expect(container.textContent).toBe(STATE_BADGE[state].label);
      unmount();
    }
  });
});

describe("movement identity", () => {
  it("gives receive, issue and use different labels, icons and colours", () => {
    const kinds = Object.values(MOVEMENT_KINDS);
    expect(new Set(kinds.map((k) => k.label)).size).toBe(3);
    expect(new Set(kinds.map((k) => k.icon)).size).toBe(3);
    expect(new Set(kinds.map((k) => k.text)).size).toBe(3);
    expect(MOVEMENT_KINDS.ISSUE.effect).toMatch(/unchanged/);
  });

  it("labels both transfer legs as issues, never as use", () => {
    render(
      <>
        <MovementTypeBadge type="INTERNAL_TRANSFER_OUT" />
        <MovementTypeBadge type="INTERNAL_TRANSFER_IN" />
        <MovementTypeBadge type="CONSUMPTION" />
      </>,
    );
    expect(screen.getByText("Issued out")).toBeInTheDocument();
    expect(screen.getByText("Issued in")).toBeInTheDocument();
    expect(screen.getByText("Used")).toBeInTheDocument();
  });
});

function Probe({ facilityId }: { facilityId: string | null }) {
  const q = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  return <p data-testid="state">{q.status === "ok" ? `ok:${q.data.length}` : q.status === "unavailable" ? `unavailable:${q.key}` : q.status}</p>;
}

describe("service gateway", () => {
  it("reports an unregistered Track A method as unavailable, by name", () => {
    render(
      <ServicesProvider value={{}}>
        <Probe facilityId="f1" />
      </ServicesProvider>,
    );
    expect(screen.getByTestId("state")).toHaveTextContent("unavailable:inventory.listStock");
  });

  it("uses a registered implementation without any UI change", async () => {
    const reg: ServiceRegistry = { inventory: { listStock: async () => [] } };
    render(
      <ServicesProvider value={reg}>
        <Probe facilityId="f1" />
      </ServicesProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("ok:0"));
  });

  it("waits for inputs such as the active facility", () => {
    const reg: ServiceRegistry = { inventory: { listStock: async () => [] } };
    render(
      <ServicesProvider value={reg}>
        <Probe facilityId={null} />
      </ServicesProvider>,
    );
    expect(screen.getByTestId("state")).toHaveTextContent("waiting");
  });

  it("names the method and its fields in the unavailable panel", () => {
    render(<UnavailablePanel serviceKey="inventory.getProductDetail" />);
    expect(screen.getByText(SERVICE_NEEDS["inventory.getProductDetail"].signature)).toBeInTheDocument();
    expect(screen.getByText(/batches\[\] in FEFO order/)).toBeInTheDocument();
  });
});

describe("preview data", () => {
  it("is used by default until Track A registers services, and is labelled", async () => {
    const { usingPreviewData, registry } = await import("@/components/service-gateway/registry");
    expect(usingPreviewData).toBe(true);
    const runways = await registry.overview!.listRunways!("northgate", 21);
    const gloves = runways.find((r) => r.productId === "gloves")!;
    expect(gloves.runsOutOn).toBe("2026-12-04");
    expect(gloves.projection).toHaveLength(22);
  });

  it("previews a move without changing the facility total, and an early receipt closing the gap", async () => {
    const { previewRegistry } = await import("@/components/service-gateway/preview/preview-services");
    const base = { transactionId: "t", facilityId: "northgate", productId: "gloves", unitOfMeasure: "boxes", occurredAt: "2026-11-30" };
    const move = await previewRegistry.movements!.previewMovement!({ ...base, kind: "ISSUE", quantity: 8, sourceLocationId: "CS", destinationLocationId: "ED" });
    expect(move.facilityUsableAfter).toBe(move.facilityUsableBefore);
    expect(move.runsOutOnAfter).toBe(move.runsOutOnBefore);
    const early = await previewRegistry.movements!.previewMovement!({ ...base, kind: "RECEIPT", quantity: 60, locationId: "CS", occurredAt: "2026-12-02" });
    expect(early.runsOutOnAfter).toBeNull();
  });

  it("never offers saving", () => {
    // recordMovement stays absent so the drawer says saving needs Track A's ledger.
    return import("@/components/service-gateway/preview/preview-services").then(({ previewRegistry }) => expect(previewRegistry.movements?.recordMovement).toBeUndefined());
  });
});

describe("record context in the URL", () => {
  it("round-trips kind, product, batch and location and keeps other params", () => {
    const href = recordHref("/inventory/p1", "?q=glove", { kind: "ISSUE", productId: "p1", batchId: "b2", locationId: "l3", destinationId: "l4", quantity: 8, occurredAt: "2026-12-02" });
    const sp = new URLSearchParams(href.split("?")[1]);
    expect(sp.get("q")).toBe("glove");
    expect(parseRecordParams(sp)).toEqual({ kind: "ISSUE", productId: "p1", batchId: "b2", locationId: "l3", destinationId: "l4", quantity: 8, occurredAt: "2026-12-02" });
  });

  it("ignores unknown record types", () => {
    expect(parseRecordParams(new URLSearchParams("record=delete"))).toBeNull();
  });
});

function DrawerHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Record a stock movement">
        <input aria-label="Quantity" />
        <button>Last</button>
      </Drawer>
    </>
  );
}

describe("responsive drawer", () => {
  it("moves focus in, traps Tab, closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<DrawerHarness />);
    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Record a stock movement" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 6; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    expect(document.activeElement).toBe(trigger);
  });
});

describe("stock table row card", () => {
  it("always shows name, usable quantity with unit, and status", () => {
    const row: ProductStockRow = { productId: "p1", name: "Test item", localCode: "T-1", category: "Test", productType: "CONSUMABLE", unitOfMeasure: "box", usableQuantity: 12, onHandQuantity: 14, daysOfCover: 3, nextExpiry: null, locationCount: 2, state: "LOW" };
    render(<StockTable rows={[row]} hrefFor={() => "/inventory/p1"} />);
    const card = screen.getAllByRole("link", { name: /Test item/ })[0];
    expect(card).toHaveTextContent("12 box");
    expect(card).toHaveTextContent("Low stock");
  });
});
