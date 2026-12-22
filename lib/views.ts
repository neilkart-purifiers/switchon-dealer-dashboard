import type { Config, Dealer } from "./types";

/** Dealer without the PIN hash, for the admin screen. */
export const publicDealer = ({ pinHash, ...d }: Dealer) => ({ ...d, hasPin: !!pinHash });
export type AdminDealer = ReturnType<typeof publicDealer>;



/** Payment details as dealers see them. */
export function paymentView(cfg: Config) {
  const p = cfg.payment!;
  const qrUrl = !p.qrId ? "/upi-qr.jpg" : p.qrId === "none" ? null : "/api/files/" + p.qrId;
  return { name: p.name, bank: p.bank, account: p.account, ifsc: p.ifsc, accountType: p.accountType, upi: p.upi, qrUrl };
}
export type PaymentView = ReturnType<typeof paymentView>;
