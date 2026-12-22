import { db } from "@/lib/store";
import { paymentView } from "@/lib/views";
import SettingsForm from "@/components/SettingsForm";

export default async function SettingsPage() {
  const cfg = await db().getConfig();
  return <SettingsForm wa={cfg.wa} business={cfg.business} payment={paymentView(cfg)} isDefaultQr={!cfg.payment?.qrId} />;
}
