import OrderForm from "@/components/OrderForm";
import { db } from "@/lib/store";
import { fmtDate } from "@/lib/pricing";
import { paymentView } from "@/lib/views";

export const dynamic = "force-dynamic";

export default async function OrderPage() {
  const cfg = await db().getConfig();
  const products = cfg.products.filter((p) => p.active).map(({ type, code, desc, dp, slabs }) => ({ type, code, desc, dp, slabs }));
  const dealers = cfg.dealers
    .filter((d) => d.active)
    .map(({ id, name, city }) => ({ id, name, city }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  return <OrderForm products={products} dealers={dealers} business={cfg.business} waShow={"+" + cfg.wa} priceDate={fmtDate(cfg.pricesUpdatedAt)} payment={paymentView(cfg)} />;
}
