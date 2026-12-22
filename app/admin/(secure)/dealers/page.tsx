import { db } from "@/lib/store";
import { publicDealer } from "@/lib/views";
import DealersEditor from "@/components/DealersEditor";

export default async function DealersPage() {
  const cfg = await db().getConfig();
  return <DealersEditor initial={cfg.dealers.map(publicDealer)} business={cfg.business} />;
}
