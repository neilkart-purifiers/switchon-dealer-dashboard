import { db } from "@/lib/store";
import { randomBytes } from "crypto";
import { body, clientIp, fail, ok, rateLimited } from "@/lib/http";
import { orderText, rateFor, round2, totalsOf, waLink } from "@/lib/pricing";
import type { Dealer, OrderItem } from "@/lib/types";

/** A dealer places an order. Prices are always worked out here from the current price list, never taken from the phone. */
export async function POST(req: Request) {
  if (rateLimited("order:" + clientIp(req), 10, 10 * 60_000)) return fail(429, "Too many orders from this phone. Please wait a few minutes.");
  const { dealerId = "", newDealer, items = [], expectedGrand } = await body<{ dealerId: string; newDealer: { name: string; mobile: string; city?: string }; items: { code: string; qty: number }[]; expectedGrand: number }>(req);
  if (!Array.isArray(items) || !items.length) return fail(400, "Add at least one item.");

  const cfg = await db().getConfig();
  let dealer: Dealer | undefined = dealerId ? cfg.dealers.find((d) => d.active && d.id === String(dealerId)) : undefined;
  let create = false; // "My name is not on the list": the dealer is added to the owner's list (hidden until approved) once the order is valid
  if (!dealer && newDealer) {
    const name = String(newDealer.name ?? "").replace(/\s+/g, " ").trim();
    const city = String(newDealer.city ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    const digits = String(newDealer.mobile ?? "").replace(/\D/g, "").slice(-10);
    if (name.length < 2 || name.length > 80) return fail(400, "Enter your name.");
    if (digits.length !== 10) return fail(400, "Enter a 10-digit mobile number.");
    const same = cfg.dealers.find((d) => d.mobile.split(/[,/]/).some((m) => m.replace(/\D/g, "").slice(-10) === digits));
    if (same) {
      if (!same.active && !same.pending) return fail(403, "This number is not active. Please contact Switchon.");
      dealer = same; // already known: no duplicate
    } else {
      if (rateLimited("newdealer:" + clientIp(req), 3, 60 * 60_000)) return fail(429, "Too many new names from this phone. Please contact Switchon.");
      dealer = { id: "d" + Date.now().toString(36) + randomBytes(2).toString("hex"), name, city, mobile: digits, active: false, pending: true };
      create = true;
    }
  }
  if (!dealer) return fail(400, "Select your name from the list.");
  const byCode = new Map(cfg.products.filter((p) => p.active).map((p) => [p.code, p]));
  const lines: OrderItem[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const p = byCode.get(String(it.code));
    const qty = Number(it.qty);
    if (!p) return fail(409, "A product in your order is no longer on sale. The page will reload with the new list.", { reload: true });
    if (!Number.isInteger(qty) || qty < 0 || qty > 99999) return fail(400, "Quantities must be whole numbers.");
    if (qty === 0 || seen.has(p.code)) continue;
    seen.add(p.code);
    lines.push({ code: p.code, type: p.type, desc: p.desc, dp: p.dp, qty, rate: rateFor(p, qty) });
  }
  if (!lines.length) return fail(400, "Add at least one item.");
  // keep the owner's product order on the order
  const pos = new Map(cfg.products.map((p, i) => [p.code, i]));
  lines.sort((a, b) => pos.get(a.code)! - pos.get(b.code)!);

  const totals = totalsOf(lines);
  if (typeof expectedGrand === "number" && round2(expectedGrand) !== totals.grand)
    return fail(409, "Prices changed while you were ordering. The page will reload with the new prices; check your order and send again.", { reload: true });

  if (create) await db().addDealer(dealer);
  const order = await db().addOrder({
    createdAt: new Date().toISOString(),
    status: "new",
    dealer: { id: dealer.id, name: dealer.name, city: dealer.city, mobile: dealer.mobile, ...(dealer.pending ? { isNew: true } : {}) },
    items: lines,
    totals,
    priceDate: cfg.pricesUpdatedAt,
    proofToken: randomBytes(16).toString("hex"),
  });
  return ok({ order, whatsapp: waLink(cfg.wa, orderText(order, cfg.business)) });
}
