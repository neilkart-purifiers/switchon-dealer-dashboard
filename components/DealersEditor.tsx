"use client";
import { useState } from "react";
import { dealerWa, waLink } from "@/lib/pricing";
import type { AdminDealer } from "@/lib/views";

export default function DealersEditor({ initial, business }: { initial: AdminDealer[]; business: string }) {
  const [rows, setRows] = useState<AdminDealer[]>(initial);
  const [dirty, setDirty] = useState(false);
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<{ id: string; pin: string } | null>(null);

  const edit = (i: number, patch: Partial<AdminDealer>) => { setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r))); setDirty(true); };

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/admin/dealers", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ dealers: rows }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) { setRows(j.dealers); setDirty(false); setMsg("Saved."); } else setMsg(j.error || "Not saved. Try again.");
  }

  async function newPin(d: AdminDealer) {
    if (dirty) return setMsg("Save the dealer list first, then set the PIN.");
    if (d.hasPin && !confirm(`Give ${d.name} a new PIN? The old PIN stops working and they must log in again.`)) return;
    const r = await fetch(`/api/admin/dealers/${encodeURIComponent(d.id)}/pin`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) return setMsg(j.error || "PIN not set. Try again.");
    setRows((rs) => rs.map((x) => (x.id === d.id ? { ...x, hasPin: true } : x)));
    setShown({ id: d.id, pin: j.pin });
  }

  const loginUrl = typeof window !== "undefined" ? window.location.origin + "/login" : "/login";

  return (
    <main className="wrap padbar">
      <h2>Dealers</h2>
      <p className="hint">
        Dealers log in with one of their mobile numbers and a PIN. Tap “Set PIN” to make a PIN, then send it to the dealer on WhatsApp. The PIN is shown only once;
        if a dealer forgets it, set a new one. Untick “Active” to stop a dealer from ordering.
      </p>
      <div className="panel scroll">
        <table className="t dl">
          <thead><tr><th>Dealer / firm name</th><th>City</th><th>Mobile(s)</th><th>Active</th><th>PIN</th><th /></tr></thead>
          <tbody>
            {rows.map((d, i) => (
              <tr key={d.id || "new" + i}>
                <td className="full"><input aria-label="Dealer name" value={d.name} onChange={(e) => edit(i, { name: e.target.value })} /></td>
                <td><input aria-label="City" value={d.city} onChange={(e) => edit(i, { city: e.target.value })} /></td>
                <td><input aria-label="Mobile" inputMode="tel" value={d.mobile} onChange={(e) => edit(i, { mobile: e.target.value })} /></td>
                <td><label style={{ margin: 0, display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={d.active} onChange={(e) => edit(i, { active: e.target.checked })} /> Active</label></td>
                <td>
                  {shown?.id === d.id ? (
                    <div>
                      <span className="pin">{shown.pin}</span>
                      {dealerWa(d.mobile) && (
                        <a className="b sm pri" style={{ marginLeft: 8 }} target="_blank" rel="noopener"
                          href={waLink(dealerWa(d.mobile), `${business} dealer orders\nLog in at ${loginUrl}\nMobile: ${d.mobile.split(/[,/]/)[0].trim()}\nPIN: ${shown.pin}\nKeep this PIN private.`)}>
                          Send on WhatsApp
                        </a>
                      )}
                    </div>
                  ) : (
                    <button className="b sm" type="button" disabled={!d.id} onClick={() => newPin(d)}>{d.hasPin ? "New PIN" : "Set PIN"}</button>
                  )}
                </td>
                <td><button className="b sm x" type="button" onClick={() => { setRows((rs) => rs.filter((_, k) => k !== i)); setDirty(true); }}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tools" style={{ marginTop: 12 }}>
          <button className="b" type="button" onClick={() => { setRows((rs) => [...rs, { id: "", name: "", city: "", mobile: "", active: true, hasPin: false }]); setDirty(true); }}>Add a dealer</button>
        </div>
        <label htmlFor="bulk">Paste many dealers: one per line, as Name, City, Mobile</label>
        <textarea id="bulk" className="in" rows={3} placeholder="Sharma Traders, Pune, 9876543210" value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <div className="tools" style={{ marginTop: 8 }}>
          <button className="b" type="button" onClick={() => {
            const add = bulk.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
              const [name, city = "", mobile = ""] = l.split(/\s*[,\t]\s*/);
              return { id: "", name, city, mobile, active: true, hasPin: false };
            }).filter((d) => d.name);
            setRows((rs) => [...rs, ...add]); setBulk(""); if (add.length) setDirty(true);
          }}>Add pasted dealers</button>
        </div>
      </div>
      <div className="savebar">
        <div><b>{busy ? "Saving…" : dirty ? "Unsaved changes" : msg || "All saved"}</b><br />{dirty && msg ? msg : `${rows.length} dealers · ${rows.filter((d) => d.hasPin).length} with a PIN`}</div>
        <button className="b pri" type="button" disabled={!dirty || busy} onClick={save}>Save</button>
      </div>
    </main>
  );
}
