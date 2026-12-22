import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { body, fail, ok } from "@/lib/http";
import type { OrderStatus } from "@/lib/types";

const ALLOWED: OrderStatus[] = ["new", "confirmed", "dispatched", "cancelled"];

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const { id } = await ctx.params;
  const { status } = await body<{ status: OrderStatus }>(req);
  if (!status || !ALLOWED.includes(status)) return fail(400, "Unknown status.");
  const o = await db().setStatus(Number(id), status);
  return o ? ok({ order: o }) : fail(404, "Order not found.");
}
