"use client";
import { useEffect, useMemo, useState } from "react";
import { fmtDateTime, inr, productErrors, round2 } from "@/lib/pricing";
import type { Product } from "@/lib/types";

const SLABS = 4;
type Row = { id: string; type: string; code: string; desc: string; dp: string; active: boolean; slabs: { m: string; r: string }[] };

const toRow = (p: Product): Row => ({
  id: p.id, type: p.type, code: p.code, desc: p.desc, dp: String(p.dp), active: p.active,
  slabs: Array.from({ length: SLABS }, (_, k) => (p.slabs[k] ? { m: String(p.slabs[k][0]), r: String(round2(p.dp - p.slabs[k][1])) } : { m: "", r: "" })),
});
/* The owner types slab RATES; they are stored as fixed rupees off DP (the scheme rule). */
const toProduct = (r: Row): Product => {
  const dp = parseFloat(r.dp);
  return {
    id: r.id, type: r.type, code: r.code.trim(), desc: r.desc, dp, active: r.active,
    slabs: r.slabs.filter((s) => s.m.trim() !== "" || s.r.trim() !== "").map((s) => [Number(s.m), round2(dp - Number(s.r))]),
  };
};

export default function ProductsEditor({ initial, updatedAt }: { initial: Product[]; updatedAt?: string }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map(toRow));
  const [dirty, setDirty] = useState(false);
  const [find, setFind] = useState("");
  const [state, setState] = useState<{ busy?: boolean; msg?: string; at?: string }>({ at: updatedAt });

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const products = useMemo(() => rows.map(toProduct), [rows]);
  const errs = products.map(productErrors);
  const codes = products.map((p) => p.code);
  const dup = [...new Set(codes.filter((c, i) => c && codes.indexOf(c) !== i))];
  const badNos = errs.flatMap((e, i) => (e.length ? [i + 1] : []));
  const blocked = badNos.length > 0 || dup.length > 0;

  const edit = (i: number, f: (r: Row) => Row) => { setRows((rs) => rs.map((r, k) => (k === i ? f(r) : r))); setDirty(true); };

  async function save() {
    setState((s) => ({ ...s, busy: true, msg: "" }));
    const r = await fetch("/api/admin/products", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ products }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) { setRows(j.products.map(toRow)); setDirty(false); setState({ at: j.pricesUpdatedAt, msg: "Saved. Dealers see the new prices now." }); }
    else setState((s) => ({ ...s, busy: false, msg: j.error || "Not saved. Check your internet and try again." }));
  }

  const t = find.trim().toLowerCase();
  return (
    <main className="wrap padbar">
      <h2>Products, DP and schemes</h2>
      <p className="hint">
        Each slab: from this many pieces, every piece costs the slab rate. You type the rate; it is saved as a fixed rupee reduction from DP, so if
        DP changes later the reduction stays the same. Leave a slab empty for no scheme. Untick “On sale” to hide a product from dealers without deleting it.
      </p>
      <div className="tools">
        <div><label htmlFor="find">Find a product</label><input id="find" className="in" placeholder="Code or description" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <button className="b" type="button" onClick={() => { setRows((rs) => [...rs, toRow({ id: "", type: "RO", code: "", desc: "", dp: 0, active: true, slabs: [] })]); setDirty(true); setFind(""); }}>
          Add a product
        </button>
      </div>
      <div className="grid">
        {rows.map((r, i) => {
          if (t && !(r.code + " " + r.desc).toLowerCase().includes(t)) return null;
          const dp = parseFloat(r.dp);
          return (
            <article key={i} className={"card" + (r.active ? "" : " off")}>
              <div className="hd">
                <span>{i + 1}. {r.type || "RO"}</span>
                <label><input type="checkbox" checked={r.active} onChange={(e) => edit(i, (x) => ({ ...x, active: e.target.checked }))} /> On sale</label>
              </div>
              <div><label>Material description</label><input value={r.desc} onChange={(e) => edit(i, (x) => ({ ...x, desc: e.target.value }))} /></div>
              <div className="two">
                <div><label>Material code</label><input inputMode="numeric" value={r.code} onChange={(e) => edit(i, (x) => ({ ...x, code: e.target.value }))} /></div>
                <div><label>DP (₹)</label><input inputMode="decimal" className={dp > 0 ? "" : "err"} value={r.dp} onChange={(e) => edit(i, (x) => ({ ...x, dp: e.target.value }))} /></div>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                <div className="sh"><span>From pieces</span><span>Rate ₹/pc</span><span /></div>
                {r.slabs.map((s, k) => {
                  const off = dp - Number(s.r);
                  return (
                    <div className="sl" key={k}>
                      <input inputMode="numeric" aria-label={`Slab ${k + 1} pieces`} value={s.m} onChange={(e) => edit(i, (x) => ({ ...x, slabs: x.slabs.map((y, j) => (j === k ? { ...y, m: e.target.value } : y)) }))} />
                      <input inputMode="decimal" aria-label={`Slab ${k + 1} rate`} value={s.r} onChange={(e) => edit(i, (x) => ({ ...x, slabs: x.slabs.map((y, j) => (j === k ? { ...y, r: e.target.value } : y)) }))} />
                      <span className={"o" + (s.r.trim() && off > 0 ? " ok" : "")}>{s.r.trim() && off > 0 ? inr(off) + " off" : ""}</span>
                    </div>
                  );
                })}
              </div>
              <div className="errs">{errs[i].join(". ")}{dup.includes(products[i].code) ? (errs[i].length ? ". " : "") + "Code used twice" : ""}</div>
            </article>
          );
        })}
      </div>
      <div className="savebar">
        <div>
          <b>{state.busy ? "Saving…" : blocked ? "Fix before saving" : dirty ? "Unsaved changes" : state.msg || "All saved"}</b>
          <br />
          {blocked
            ? [badNos.length ? "Check products " + badNos.join(", ") : "", dup.length ? "Repeated code " + dup.join(", ") : ""].filter(Boolean).join(" · ")
            : state.msg && dirty ? state.msg
            : `${rows.filter((r) => r.active).length} products on sale · prices last changed ${fmtDateTime(state.at) || "never"}`}
        </div>
        <button className="b pri" type="button" disabled={!dirty || blocked || state.busy} onClick={save}>Save</button>
      </div>
    </main>
  );
}
