import { db } from "@/lib/store";
import { adminOrNull, dealerOrNull } from "@/lib/auth";
import { fail } from "@/lib/http";

/** Uploaded pictures: the UPI scanner (any logged-in dealer) and payment screenshots (the owner, or the dealer who sent it). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const f = await db().getFile(id);
  if (!f) return fail(404, "Not found.");
  const admin = await adminOrNull();
  if (!admin) {
    const d = await dealerOrNull();
    if (!d || (f.kind === "proof" && f.dealerId !== d.id)) return fail(404, "Not found.");
  }
  return new Response(new Uint8Array(f.data), {
    headers: { "content-type": f.mime, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
  });
}
