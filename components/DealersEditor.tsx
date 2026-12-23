"use client";
import { useState } from "react";
import type { AdminDealer } from "@/lib/views";

export default function DealersEditor({ initial }: { initial: AdminDealer[]; business?: string }) {
  const [rows, setRows] = useState<AdminDealer[]>(initial);
  const [dirty, setDirty] = useState(false);
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const edit = (i: number, patch: Partial<AdminDealer>) => { setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r))); setDirty(true); };

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/admin/dealers", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ dealers: rows }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) { setRows(j.dealers); setDirty(false); setMsg("Saved."); } else setMsg(j.error || "Not saved. Try again.");
  }

  return (
    <main className="wrap padbar">
      <h2>Dealers</h2>
      <p className="hint">
        These names appear in the “Select your name” list on the order page, sorted A to Z. Untick “Active” to hide a dealer from the list. Dealers who pick “My name is not on the list” are added here as <b>New</b> and stay hidden until you tick Active.
      </p>
      <div className="panel scroll">
        <table className="t dl">
          <thead><tr><th>Dealer / firm name</th><th>City</th><th>Mobile(s)</th><th>Active</th><th /></tr></thead>
          <tbody>
            {rows.map((d, i) => (
              <tr key={d.id || "new" + i}>
                <td className="full"><input aria-label="Dealer name" value={d.name} onChange={(e) => edit(i, { name: e.target.value })} />{d.pending && !d.active && <span className="meta"><b>New: added from the order page.</b> Tick Active and Save to show this name in the list.</span>}</td>
                <td><input aria-label="City" value={d.city} onChange={(e) => edit(i, { city: e.target.value })} /></td>
                <td><input aria-label="Mobile" inputMode="tel" value={d.mobile} onChange={(e) => edit(i, { mobile: e.target.value })} /></td>
                <td><label style={{ margin: 0, display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={d.active} onChange={(e) => edit(i, { active: e.target.checked })} /> Active</label></td>
                <td><button className="b sm x" type="button" onClick={() => { setRows((rs) => rs.filter((_, k) => k !== i)); setDirty(true); }}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tools" style={{ marginTop: 12 }}>
          <button className="b" type="button" onClick={() => { setRows((rs) => [...rs, { id: "", name: "", city: "", mobile: "", active: true, }]); setDirty(true); }}>Add a dealer</button>
        </div>
        <label htmlFor="bulk">Paste many dealers: one per line, as Name, City, Mobile</label>
        <textarea id="bulk" className="in" rows={3} placeholder="Sharma Traders, Pune, 9876543210" value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <div className="tools" style={{ marginTop: 8 }}>
          <button className="b" type="button" onClick={() => {
            const add = bulk.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
              const [name, city = "", mobile = ""] = l.split(/\s*[,\t]\s*/);
              return { id: "", name, city, mobile, active: true, };
            }).filter((d) => d.name);
            setRows((rs) => [...rs, ...add]); setBulk(""); if (add.length) setDirty(true);
          }}>Add pasted dealers</button>
        </div>
      </div>
      <div className="savebar">
        <div><b>{busy ? "Saving…" : dirty ? "Unsaved changes" : msg || "All saved"}</b><br />{dirty && msg ? msg : `${rows.length} dealers · ${rows.filter((d) => d.active).length} active`}</div>
        <button className="b pri" type="button" disabled={!dirty || busy} onClick={save}>Save</button>
      </div>
    </main>
  );
}
