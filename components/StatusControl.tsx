"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { STATUS_LABEL } from "@/lib/pricing";
import type { OrderStatus } from "@/lib/types";

export default function StatusControl({ id, status }: { id: number; status: OrderStatus }) {
  const router = useRouter();
  const [cur, setCur] = useState(status);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function set(s: OrderStatus) {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/admin/orders/" + id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: s }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setCur(s); router.refresh(); } else setErr("Not saved. Try again.");
  }
  return (
    <>
      <label>Status</label>
      <div className="chips" role="group" aria-label="Order status">
        {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => (
          <button key={s} type="button" className={"b sm" + (s === cur ? " pri" : "")} aria-pressed={s === cur} disabled={busy} onClick={() => set(s)}>
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="msg">{err}</div>
    </>
  );
}
