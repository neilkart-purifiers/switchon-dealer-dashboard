import { db } from "@/lib/store";
import { randomBytes } from "crypto";
import { body, clientIp, fail, ok, rateLimited } from "@/lib/http";
import { orderText, rateFor, round2, totalsOf, waLink } from "@/lib/pricing";
import type { OrderItem } from "@/lib/types";

/** A dealer places an order. Prices are always worked out here from the current price list, never taken from the phone. */
export async function POST(req: Request) {
  if (rateLimited("order:" + clientIp(req), 10, 10 * 60_000)) return fail(429, "Too many orders from this phone. Please wait a few minutes.");
  const { dealerId = "", items = [], expectedGrand } = await body<{ dealerId: string; items: { code: string; qty: number }[]; expectedGrand: number }>(req);
  if (!Array.isArray(items) || !items.length) return fail(400, "Add at least one item.");

  const cfg = await db().getConfig();
  const dealer = cfg.dealers.find((d) => d.active && d.id === String(dealerId));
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

  const order = await db().addOrder({
    createdAt: new Date().toISOString(),
    status: "new",
    dealer: { id: dealer.id, name: dealer.name, city: dealer.city, mobile: dealer.mobile },
    items: lines,
    totals,
    priceDate: cfg.pricesUpdatedAt,
    proofToken: randomBytes(16).toString("hex"),
  });
  return ok({ order, whatsapp: waLink(cfg.wa, orderText(order, cfg.business)) });
}
