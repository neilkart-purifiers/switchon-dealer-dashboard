import { db } from "@/lib/store";
import { dealerOrNull } from "@/lib/auth";
import { fail, ok } from "@/lib/http";
import { readImage } from "@/lib/upload";

/** A dealer attaches a payment screenshot to one of their orders (optional, any time). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const d = await dealerOrNull();
  if (!d) return fail(401, "Please log in again.");
  const { id } = await ctx.params;
  const o = await db().getOrder(Number(id));
  if (!o || o.dealer.id !== d.id) return fail(404, "Order not found.");
  if ((o.proofs?.length ?? 0) >= 5) return fail(400, "This order already has 5 screenshots.");
  const img = await readImage(req);
  if ("error" in img) return fail(400, img.error);
  const fileId = await db().saveFile({ kind: "proof", orderId: o.id, dealerId: d.id, mime: img.mime, data: img.data });
  const order = await db().addProof(o.id, fileId);
  return ok({ order });
}
