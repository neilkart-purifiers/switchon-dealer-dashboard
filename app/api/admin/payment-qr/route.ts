import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { fail, ok } from "@/lib/http";
import { readImage } from "@/lib/upload";
import { paymentView } from "@/lib/views";

async function setQr(qrId: string | undefined) {
  const cfg = await db().getConfig();
  const old = cfg.payment!.qrId;
  cfg.payment = { ...cfg.payment!, qrId };
  await db().saveConfig(cfg);
  if (old && old !== "none" && old !== qrId) await db().deleteFile(old);
  return paymentView(cfg);
}

/** Upload a new UPI scanner picture. */
export async function POST(req: Request) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const img = await readImage(req);
  if ("error" in img) return fail(400, img.error);
  const id = await db().saveFile({ kind: "qr", mime: img.mime, data: img.data });
  return ok({ payment: await setQr(id) });
}

/** ?to=none hides the scanner; ?to=default goes back to the original Switchon scanner. */
export async function DELETE(req: Request) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const to = new URL(req.url).searchParams.get("to");
  return ok({ payment: await setQr(to === "default" ? undefined : "none") });
}
