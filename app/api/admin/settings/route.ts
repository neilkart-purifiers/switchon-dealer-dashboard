import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { body, fail, ok } from "@/lib/http";
import type { PaymentInfo } from "@/lib/types";

export async function PUT(req: Request) {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const { wa = "", business = "", payment } = await body<{ wa: string; business: string; payment: Partial<PaymentInfo> }>(req);
  const digits = String(wa).replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(digits)) return fail(400, "WhatsApp number: country code + number, 10 to 15 digits.");
  if (!String(business).trim()) return fail(400, "Business name is needed.");
  const cfg = await db().getConfig();
  cfg.wa = digits;
  cfg.business = String(business).trim();
  if (payment) {
    const s = (v: unknown) => String(v ?? "").trim();
    const upi = s(payment.upi);
    if (upi && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) return fail(400, "UPI ID looks wrong. It should look like name@bank.");
    cfg.payment = {
      ...cfg.payment!,
      name: s(payment.name), bank: s(payment.bank), account: s(payment.account).replace(/\s/g, ""),
      ifsc: s(payment.ifsc).toUpperCase(), accountType: s(payment.accountType), upi,
    };
  }
  await db().saveConfig(cfg);
  return ok({ wa: cfg.wa, business: cfg.business });
}
