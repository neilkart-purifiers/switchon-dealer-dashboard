import type { Config, Dealer, Order } from "./types";

/** Dealer without the (unused) PIN hash. */
export const publicDealer = ({ pinHash, ...d }: Dealer) => d;
export type AdminDealer = ReturnType<typeof publicDealer>;

/** An order without its private upload token (the token is only given to the phone that placed it). */
export const publicOrder = ({ proofToken, ...o }: Order) => o;



/** Payment details as dealers see them. */
export function paymentView(cfg: Config) {
  const p = cfg.payment!;
  const qrUrl = !p.qrId ? "/upi-qr.jpg" : p.qrId === "none" ? null : "/api/files/" + p.qrId;
  return { name: p.name, bank: p.bank, account: p.account, ifsc: p.ifsc, accountType: p.accountType, upi: p.upi, qrUrl };
}
export type PaymentView = ReturnType<typeof paymentView>;
