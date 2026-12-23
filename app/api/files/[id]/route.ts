import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { fail } from "@/lib/http";

/** Uploaded pictures: the UPI scanner is public (the order page shows it); payment screenshots are for the admin only. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const f = await db().getFile(id);
  if (!f) return fail(404, "Not found.");
  if (f.kind === "proof" && !(await adminOrNull())) return fail(404, "Not found.");
  return new Response(new Uint8Array(f.data), {
    headers: { "content-type": f.mime, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
  });
}
