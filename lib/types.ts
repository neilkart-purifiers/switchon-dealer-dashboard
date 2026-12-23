/** One scheme slab: from `min` pieces, every piece is `off` rupees below DP. */
export type Slab = [min: number, off: number];

export interface Product {
  id: string;
  type: string;
  code: string;
  desc: string; // kept exactly as in the master list, including stray spaces
  dp: number;
  active: boolean;
  slabs: Slab[];
}

export interface Dealer {
  id: string;
  name: string;
  city: string;
  mobile: string; // one or more numbers, comma separated
  active: boolean;
  pending?: boolean; // added by the dealer from the order page; hidden from the list until the owner ticks Active
  pinHash?: string;
}

export interface PaymentInfo {
  name: string;
  bank: string;
  account: string;
  ifsc: string;
  accountType: string;
  upi: string; // optional UPI ID, e.g. name@bank
  qrId?: string; // UPI scanner: unset = the bundled one (public/upi-qr.jpg), "none" = no scanner, else an uploaded file id
}

export interface Config {
  payment?: PaymentInfo;
  wa: string; // owner's WhatsApp number, digits with country code
  business: string;
  products: Product[];
  dealers: Dealer[];
  pricesUpdatedAt?: string;
}

export type OrderStatus = "new" | "confirmed" | "dispatched" | "cancelled";

export interface OrderItem {
  code: string;
  type: string;
  desc: string;
  dp: number;
  qty: number;
  rate: number;
}

export interface Totals {
  items: number;
  pcs: number;
  dp: number;
  grand: number;
}

export interface Order {
  id: number;
  no: string;
  createdAt: string;
  status: OrderStatus;
  dealer: { id: string; name: string; city: string; mobile: string; isNew?: boolean };
  items: OrderItem[];
  totals: Totals;
  priceDate?: string;
  proofs?: { id: string; at: string }[]; // payment screenshots the dealer attached
  proofToken?: string; // secret kept by the phone that placed the order; needed to attach screenshots
}

export interface StoredFile {
  id: string;
  kind: "qr" | "proof";
  orderId?: number;
  dealerId?: string;
  mime: string;
  data: Buffer;
}

/** Product as the dealer page sees it. */
export type PublicProduct = Pick<Product, "type" | "code" | "desc" | "dp" | "slabs">;
