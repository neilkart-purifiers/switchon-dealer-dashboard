import OrderForm from "@/components/OrderForm";
import { requireDealerPage } from "@/lib/auth";
import { db } from "@/lib/store";
import { fmtDate } from "@/lib/pricing";
import { paymentView } from "@/lib/views";

export default async function OrderPage() {
  await requireDealerPage();
  const cfg = await db().getConfig();
  const products = cfg.products.filter((p) => p.active).map(({ type, code, desc, dp, slabs }) => ({ type, code, desc, dp, slabs }));
  return <OrderForm products={products} business={cfg.business} waShow={"+" + cfg.wa} priceDate={fmtDate(cfg.pricesUpdatedAt)} payment={paymentView(cfg)} />;
}
