import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { body, fail, ok } from "@/lib/http";
import type { Dealer } from "@/lib/types";
import { publicDealer } from "@/lib/views";

export async function PUT(req: Request) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const { dealers } = await body<{ dealers: Dealer[] }>(req);
  if (!Array.isArray(dealers)) return fail(400, "No dealers sent.");
  const cfg = await db().getConfig();
  const old = new Map(cfg.dealers.map((d) => [d.id, d]));
  cfg.dealers = dealers
    .filter((d) => String(d.name ?? "").trim())
    .map((d, i) => ({
      id: String(d.id || "d" + Date.now().toString(36) + i),
      name: String(d.name).trim(),
      city: String(d.city ?? "").trim(),
      mobile: String(d.mobile ?? "").trim(),
      active: d.active !== false,
      pending: d.active !== false ? undefined : d.pending || undefined, // ticking Active approves a new dealer
      pinHash: old.get(d.id)?.pinHash, // PINs only change through the PIN button
    }));
  await db().saveConfig(cfg);
  return ok({ dealers: cfg.dealers.map(publicDealer) });
}
