"use client";
import { useState } from "react";
import { shrinkImage, uploadImage } from "@/lib/image";

/** Optional payment screenshot for an order that is already placed. */
export default function ProofUpload({ orderId, proofs: initial = [], onAttached }: { orderId: number; proofs?: { id: string; at: string }[]; onAttached?: (proofs: { id: string; at: string }[]) => void }) {
  const [proofs, setProofs] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    setMsg("Uploading…");
    try {
      const small = await shrinkImage(f);
      const r = await uploadImage(`/api/orders/${orderId}/proof`, small);
      if (r.ok) { setProofs(r.data.order.proofs || []); onAttached?.(r.data.order.proofs || []); setMsg("Screenshot attached. Switchon can see it now."); }
      else setMsg(r.data.error || "Not attached. Try again.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Not attached. Try again.");
    }
    setBusy(false);
  }
  return (
    <div className="proof">
      {proofs.length > 0 && (
        <div className="thumbs">
          {proofs.map((p) => (
            <a key={p.id} href={"/api/files/" + p.id} target="_blank" rel="noopener"><img src={"/api/files/" + p.id} alt="Payment screenshot" /></a>
          ))}
        </div>
      )}
      <label className={"b" + (busy ? " dis" : "")} style={{ margin: 0 }}>
        <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
        {proofs.length ? "Attach another screenshot" : "Attach payment screenshot (optional)"}
      </label>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
