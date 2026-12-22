import { randomInt } from "crypto";
import { db } from "@/lib/store";
import { adminOrNull, hashPin } from "@/lib/auth";
import { body, fail, ok } from "@/lib/http";

/** Sets a new PIN (typed by the owner, or random). The PIN is shown once and stored only as a hash. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const { id } = await ctx.params;
  const { pin: typed } = await body<{ pin: string }>(req);
  const pin = typed ? String(typed) : String(randomInt(0, 10000)).padStart(4, "0");
  if (!/^\d{4,6}$/.test(pin)) return fail(400, "PIN must be 4 to 6 digits.");
  const cfg = await db().getConfig();
  const d = cfg.dealers.find((x) => x.id === id);
  if (!d) return fail(404, "Save the dealer list first, then set the PIN.");
  d.pinHash = await hashPin(pin);
  await db().saveConfig(cfg);
  return ok({ pin });
}
