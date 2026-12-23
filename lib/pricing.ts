import type { Order, OrderItem, Product, Slab, Totals } from "./types";

/** Rupees off per piece for this quantity: the highest slab reached applies to every piece. */
export function offFor(slabs: Slab[], qty: number): number {
  let o = 0;
  for (const [min, off] of slabs) if (qty >= min) o = off;
  return o;
}

export function rateFor(p: { dp: number; slabs: Slab[] }, qty: number): number {
  return round2(p.dp - offFor(p.slabs, qty));
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const inr = (n: number) => "₹" + round2(n).toLocaleString("en-IN");

export function totalsOf(items: { dp: number; qty: number; rate: number }[]): Totals {
  const t: Totals = { items: 0, pcs: 0, dp: 0, grand: 0 };
  for (const it of items) {
    if (it.qty <= 0) continue;
    t.items++;
    t.pcs += it.qty;
    t.dp += it.qty * it.dp;
    t.grand += it.qty * it.rate;
  }
  t.dp = round2(t.dp);
  t.grand = round2(t.grand);
  return t;
}

/** Errors in one product's DP and slabs; empty when fine. */
export function productErrors(p: Product): string[] {
  const e: string[] = [];
  if (!(p.dp > 0)) e.push("DP must be more than 0");
  if (!String(p.code).trim() || !String(p.desc).trim()) e.push("Code and description are needed");
  p.slabs.forEach(([m, o], k) => {
    if (!(Number.isInteger(m) && m >= 1)) e.push(`Slab ${k + 1}: pieces must be a whole number`);
    if (!(o > 0 && o < p.dp)) e.push(`Slab ${k + 1}: rate must be below DP and above 0`);
    if (k && m <= p.slabs[k - 1][0]) e.push(`Slab ${k + 1}: pieces must be more than slab ${k}`);
    if (k && o < p.slabs[k - 1][1]) e.push(`Slab ${k + 1}: rate is higher than slab ${k}`);
  });
  return e;
}

export const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric" }) : "";

export const fmtDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "";

/** The WhatsApp message for an order (same layout dealers already know). */
export function orderText(o: Pick<Order, "no" | "createdAt" | "dealer" | "items" | "totals" | "priceDate">, business: string) {
  const L = [
    `*LIVPURE SF ORDER ${o.no} - ${business.toUpperCase()}*`,
    "*Dealer: " + o.dealer.name + "*" + (o.dealer.isNew ? " (NEW DEALER - not on list yet)" : ""),
    ...(o.dealer.city ? ["City: " + o.dealer.city] : []),
    ...(o.dealer.mobile ? ["Mobile: " + o.dealer.mobile] : []),
    "Date: " + fmtDate(o.createdAt),
    ...(o.priceDate ? ["Price list: " + fmtDate(o.priceDate)] : []),
    "",
  ];
  o.items.forEach((it: OrderItem, k) => {
    L.push(`${k + 1}. ${it.code} ${it.desc.trim()}`);
    L.push(`   Qty ${it.qty} x ${inr(it.rate)} = ${inr(it.qty * it.rate)}${it.rate < it.dp ? " (DP " + inr(it.dp) + ")" : ""}`);
  });
  L.push(
    "",
    `Items: ${o.totals.items}  Pieces: ${o.totals.pcs}`,
    "Value at DP: " + inr(o.totals.dp),
    "Scheme savings: " + inr(o.totals.dp - o.totals.grand),
    "*GRAND TOTAL: " + inr(o.totals.grand) + "*",
  );
  return L.join("\n");
}

export const waLink = (number: string, text: string) =>
  "https://wa.me/" + number.replace(/\D/g, "") + "?text=" + encodeURIComponent(text);

/** First mobile of a dealer, as an Indian WhatsApp number (91 + 10 digits) when it looks like one. */
export function dealerWa(mobile: string): string {
  const first = (mobile.split(/[,/]/)[0] || "").replace(/\D/g, "");
  if (first.length === 10) return "91" + first;
  return first;
}

export const STATUS_LABEL: Record<Order["status"], string> = {
  new: "New",
  confirmed: "Confirmed",
  dispatched: "Dispatched",
  cancelled: "Cancelled",
};
