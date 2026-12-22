"use client";
import { useState } from "react";
import { uploadImage } from "@/lib/image";
import type { PaymentView } from "@/lib/views";

const FIELDS: [keyof PaymentView, string][] = [
  ["name", "Account name"], ["bank", "Bank"], ["account", "Account number"], ["ifsc", "IFSC code"], ["accountType", "Account type"], ["upi", "UPI ID (optional)"],
];

export default function SettingsForm(props: { wa: string; business: string; payment: PaymentView; isDefaultQr: boolean }) {
  const [wa, setWa] = useState(props.wa);
  const [business, setBusiness] = useState(props.business);
  const [pay, setPay] = useState(props.payment);
  const [isDefault, setIsDefault] = useState(props.isDefaultQr);
  const [msg, setMsg] = useState("");
  const [qrMsg, setQrMsg] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Saving…");
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ wa, business, payment: pay }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setMsg(r?.ok ? "Saved." : j.error || "Not saved. Try again.");
  }
  async function qrFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setQrMsg("Uploading…");
    const r = await uploadImage("/api/admin/payment-qr", f); // sent as it is, so the scanner stays sharp
    if (r.ok) { setPay((p) => ({ ...p, qrUrl: r.data.payment.qrUrl })); setIsDefault(false); setQrMsg("New scanner saved. Dealers see it now."); }
    else setQrMsg(r.data.error || "Not uploaded. Try again.");
  }
  async function qrReset(to: "none" | "default") {
    if (to === "none" && !confirm("Hide the UPI scanner from dealers? They will see bank details only.")) return;
    const r = await fetch("/api/admin/payment-qr?to=" + to, { method: "DELETE" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) { setPay((p) => ({ ...p, qrUrl: j.payment.qrUrl })); setIsDefault(to === "default"); setQrMsg(to === "none" ? "Scanner hidden." : "Original scanner is back."); }
    else setQrMsg("Not changed. Try again.");
  }

  return (
    <main className="wrap" style={{ maxWidth: 640 }}>
      <form onSubmit={save}>
        <h2>Business</h2>
        <div className="panel f">
          <label htmlFor="business">Business name (shown on orders)</label>
          <input id="business" value={business} onChange={(e) => setBusiness(e.target.value)} />
          <label htmlFor="wa">WhatsApp number for orders: country code + number</label>
          <input id="wa" inputMode="numeric" value={wa} onChange={(e) => setWa(e.target.value)} />
        </div>

        <h2>Payment details for dealers</h2>
        <p className="hint">Dealers see these only when they tap “Payment details”. Paying and attaching a screenshot are optional for them.</p>
        <div className="panel f">
          {FIELDS.map(([k, label]) => (
            <div key={k}>
              <label htmlFor={"p-" + k}>{label}</label>
              <input id={"p-" + k} value={String(pay[k] ?? "")} onChange={(e) => setPay((p) => ({ ...p, [k]: e.target.value }))} />
            </div>
          ))}
        </div>
        <div className="msg" role="status" style={{ color: msg === "Saved." ? "var(--green)" : undefined }}>{msg}</div>
        <button className="btn pri">Save settings</button>
      </form>

      <h2>UPI scanner</h2>
      <div className="panel">
        {pay.qrUrl ? <img className="qr" src={pay.qrUrl} alt="Current UPI scanner" style={{ maxWidth: 240 }} /> : <div className="qr none">No scanner. Dealers see bank details only.</div>}
        <div className="tools" style={{ marginTop: 12, marginBottom: 0 }}>
          <label className="b pri" style={{ margin: 0 }}>
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={qrFile} />
            {pay.qrUrl ? "Replace scanner" : "Upload scanner"}
          </label>
          {pay.qrUrl && <button className="b x" type="button" onClick={() => qrReset("none")}>Hide scanner</button>}
          {!isDefault && <button className="b" type="button" onClick={() => qrReset("default")}>Use original scanner</button>}
        </div>
        {qrMsg && <p className="note" role="status">{qrMsg}</p>}
      </div>
      <p className="note">The admin password is set on the server (ADMIN_PASSWORD). Change it there and redeploy.</p>
    </main>
  );
}
