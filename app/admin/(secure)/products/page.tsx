import { db } from "@/lib/store";
import ProductsEditor from "@/components/ProductsEditor";

export default async function ProductsPage() {
  const cfg = await db().getConfig();
  return <ProductsEditor initial={cfg.products} updatedAt={cfg.pricesUpdatedAt} />;
}
