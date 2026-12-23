import { timingSafeEqual } from "crypto";
import { db } from "@/lib/store";
import { clientIp, fail, ok, rateLimited } from "@/lib/http";
import { readImage } from "@/lib/upload";
import { publicOrder } from "@/lib/views";

/** Attaches a payment screenshot to an order. Needs the order's private token (sent only to the phone that placed it). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (rateLimited("proof:" + clientIp(req), 30, 10 * 60_000)) return fail(429, "Too many uploads. Please wait a few minutes.");
  const { id } = await ctx.params;
  const o = await db().getOrder(Number(id));
  const sent = Buffer.from(req.headers.get("x-order-token") || "");
  const want = Buffer.from(o?.proofToken || "");
  if (!o || !want.length || sent.length !== want.length || !timingSafeEqual(sent, want)) return fail(404, "Order not found.");
  if ((o.proofs?.length ?? 0) >= 5) return fail(400, "This order already has 5 screenshots.");
  const img = await readImage(req);
  if ("error" in img) return fail(400, img.error);
  const fileId = await db().saveFile({ kind: "proof", orderId: o.id, dealerId: o.dealer.id, mime: img.mime, data: img.data });
  const order = await db().addProof(o.id, fileId);
  return ok({ order: order ? publicOrder(order) : null });
}
