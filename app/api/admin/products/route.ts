import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { body, fail, ok } from "@/lib/http";
import { productErrors, round2 } from "@/lib/pricing";
import type { Product } from "@/lib/types";

export async function PUT(req: Request) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const { products } = await body<{ products: Product[] }>(req);
  if (!Array.isArray(products)) return fail(400, "No products sent.");
  const clean: Product[] = products.map((p, i) => ({
    id: String(p.id || "p" + Date.now().toString(36) + i),
    type: String(p.type ?? "RO"),
    code: String(p.code ?? "").trim(),
    desc: String(p.desc ?? ""), // not trimmed: descriptions are kept exactly
    dp: round2(Number(p.dp)),
    active: !!p.active,
    slabs: (Array.isArray(p.slabs) ? p.slabs : []).slice(0, 6).map(([m, o]) => [Number(m), round2(Number(o))] as [number, number]),
  }));
  const bad = clean.flatMap((p, i) => productErrors(p).map((e) => `Product ${i + 1}: ${e}`));
  const codes = clean.map((p) => p.code);
  const dup = codes.filter((c, i) => codes.indexOf(c) !== i);
  if (dup.length) bad.push("Repeated code " + [...new Set(dup)].join(", "));
  if (bad.length) return fail(400, bad.slice(0, 5).join(". "));

  const cfg = await db().getConfig();
  const changed = JSON.stringify(cfg.products) !== JSON.stringify(clean);
  if (changed) {
    cfg.products = clean;
    cfg.pricesUpdatedAt = new Date().toISOString();
    await db().saveConfig(cfg);
  }
  return ok({ products: cfg.products, pricesUpdatedAt: cfg.pricesUpdatedAt });
}
