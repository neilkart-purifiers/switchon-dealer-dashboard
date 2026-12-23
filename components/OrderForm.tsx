"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { inr, rateFor, totalsOf } from "@/lib/pricing";
import type { Order, PublicProduct } from "@/lib/types";
import type { PaymentView } from "@/lib/views";
import { shrinkImage, uploadImage } from "@/lib/image";
import PaymentDetails from "./PaymentDetails";
import ProofUpload from "./ProofUpload";

import { DRAFT_KEY } from "@/lib/draft";

const NEW_DEALER = "__new";
type Props = { products: PublicProduct[]; dealers: { id: string; name: string; city: string }[]; business: string; waShow: string; priceDate: string; payment: PaymentView };

export default function OrderForm({ products: P, dealers, business, waShow, priceDate, payment }: Props) {
  const [shot, setShot] = useState<File | null>(null); // optional payment screenshot chosen before placing
  const [shotMsg, setShotMsg] = useState("");
  const router = useRouter();
  const [q, setQ] = useState<Record<string, number>>({});
  const [bad, setBad] = useState<Record<string, string>>({}); // code -> invalid text typed
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [placed, setPlaced] = useState<{ order: Order; whatsapp: string } | null>(null);
  const [armed, setArmed] = useState(false);
  const [dealerId, setDealerId] = useState(""); // a dealer id, "" (nothing chosen) or NEW_DEALER
  const [nd, setNd] = useState({ name: "", mobile: "", city: "" }); // details typed by a dealer who is not on the list
  const [token, setToken] = useState(""); // private key for attaching screenshots to the order just placed
  const [proofIds, setProofIds] = useState<string[]>([]); // screenshots attached to the placed order
  const loaded = useRef(false);

  // restore the draft kept on this phone (also used by "Order again")
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (s && typeof s === "object") {
        const codes = new Set(P.map((p) => p.code));
        setQ(Object.fromEntries(Object.entries(s).filter(([c, n]) => codes.has(c) && Number.isInteger(n) && (n as number) > 0)) as Record<string, number>);
      }
    } catch {}
    try {
      const d = localStorage.getItem("swDealer1");
      if (d === NEW_DEALER) {
        const saved = JSON.parse(localStorage.getItem("swNewDealer1") || "null");
        if (saved && typeof saved === "object") { setNd({ name: String(saved.name ?? ""), mobile: String(saved.mobile ?? ""), city: String(saved.city ?? "") }); setDealerId(NEW_DEALER); }
      } else if (d && dealers.some((x) => x.id === d)) setDealerId(d);
    } catch {}
    loaded.current = true;
  }, [P, dealers]);
  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(q)); } catch {}
  }, [q]);

  const lines = useMemo(
    () => P.filter((p) => q[p.code] > 0).map((p) => ({ ...p, qty: q[p.code], rate: rateFor(p, q[p.code]) })),
    [P, q],
  );
  const t = totalsOf(lines);
  const hasBad = Object.keys(bad).length > 0;
  const newName = dealerId === NEW_DEALER;
  const why = hasBad ? "Fix the red quantity: whole numbers only." : !dealerId ? "Select your name." : newName && nd.name.trim().length < 2 ? "Enter your name." : newName && nd.mobile.replace(/\D/g, "").length < 10 ? "Enter a 10-digit mobile number." : !t.items ? "Add at least one item." : "";

  const setQty = (code: string, n: number) => {
    setQ((o) => ({ ...o, [code]: Math.max(0, Math.min(99999, n)) }));
    setBad(({ [code]: _, ...rest }) => rest);
    setPlaced(null);
  };
  const typed = (code: string, v: string) => {
    v = v.trim();
    if (v === "") return setQty(code, 0);
    if (/^\d+$/.test(v)) return setQty(code, parseInt(v, 10));
    setQ((o) => ({ ...o, [code]: 0 }));
    setBad((b) => ({ ...b, [code]: v }));
  };

  async function place() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...(newName ? { newDealer: nd } : { dealerId }), items: lines.map((l) => ({ code: l.code, qty: l.qty })), expectedGrand: t.grand }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r) return setErr("Could not reach the server. Check your internet and try again. Your quantities are kept.");
    if (!r.ok) {
      setErr(j.error || "The order was not placed. Try again.");
      if (j.reload) router.refresh();
      return;
    }
    if (newName) { try { localStorage.setItem("swNewDealer1", JSON.stringify(nd)); } catch {} }
    setQ({});
    setToken(j.order.proofToken || "");
    if (shot) {
      // the order is already saved; a failed screenshot upload never undoes it
      try {
        const small = await shrinkImage(shot);
        const u = await uploadImage(`/api/orders/${j.order.id}/proof`, small, j.order.proofToken);
        if (u.ok) { j.order = u.data.order; setProofIds(j.order.proofs.map((p: { id: string }) => p.id)); }
        setShotMsg(u.ok ? "" : "The order is placed, but the screenshot did not upload. Attach it again below.");
      } catch {
        setShotMsg("The order is placed, but the screenshot did not upload. Attach it again below.");
      }
      setShot(null);
    }
    setPlaced(j);
    setTimeout(() => document.getElementById("sent")?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }

  /** WhatsApp links carry text only, so the order text gets the link(s) to the payment screenshot(s) added at the end. */
  const waHref = (() => {
    if (!placed) return "#";
    const ids = (proofIds.length ? proofIds : placed.order.proofs?.map((p) => p.id)) ?? [];
    if (!ids.length) return placed.whatsapp;
    const u = new URL(placed.whatsapp);
    const links = ids.map((id) => `${window.location.origin}/api/files/${id}`).join("\n");
    const who = newName ? nd.name.trim() : dealers.find((d) => d.id === dealerId)?.name;
    u.searchParams.set("text", (u.searchParams.get("text") ?? "") + `\n\nPayment screenshot${who ? " (" + who + ")" : ""}:\n${links}`);
    return u.toString();
  })();

  return (
    <main className="wrap order">
      <section className="list" aria-label="Products">
        {P.map((p, i) => {
          const n = q[p.code] || 0, r = rateFor(p, n);
          const hitOff = p.slabs.reduce((o, [m, off]) => (n >= m ? off : o), 0);
          return (
            <article key={p.code} className={"item" + (n > 0 ? " on" : "")}>
              <div className="meta">{i + 1}. {p.type} · {p.code}</div>
              <div className="desc">{p.desc}</div>
              <div className="dp">DP <b>{inr(p.dp)}</b></div>
              <div className="step">
                <button type="button" aria-label="One less" onClick={() => setQty(p.code, n - 1)}>−</button>
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  aria-label={"Quantity for " + p.desc}
                  placeholder="0"
                  className={bad[p.code] !== undefined ? "bad" : ""}
                  value={bad[p.code] ?? (n || "")}
                  onChange={(e) => typed(p.code, e.target.value)}
                />
                <button type="button" aria-label="One more" onClick={() => setQty(p.code, n + 1)}>+</button>
              </div>
              {p.slabs.length > 0 && (
                <div className="slabs">
                  {p.slabs.map(([m, off]) => (
                    <span key={m} className={"slab" + (n >= m && hitOff === off ? " hit" : "")}>{m}+ pcs: {inr(p.dp - off)}</span>
                  ))}
                </div>
              )}
              {n > 0 && (
                <div className="line">
                  <span>{n} × {inr(r)} = <b>{inr(n * r)}</b></span>
                  {r < p.dp && <span className="sv">You save {inr(n * (p.dp - r))}</span>}
                </div>
              )}
            </article>
          );
        })}
      </section>

      <aside className="sum" id="review">
        <h2>Your order</h2>
        <div className="dealerpick">
        <label htmlFor="dealer">Your name (dealer / firm)</label>
        <select
          id="dealer"
          className={"in" + (dealerId ? "" : " need")}
          value={dealerId}
          onChange={(e) => { setDealerId(e.target.value); setPlaced(null); try { localStorage.setItem("swDealer1", e.target.value); } catch {} }}
        >
          <option value="">Select your name</option>
          {dealers.map((d) => <option key={d.id} value={d.id}>{d.name}{d.city ? " - " + d.city : ""}</option>)}
          <option value={NEW_DEALER}>My name is not on the list</option>
        </select>
        {newName && (
          <div className="newdealer">
            <label htmlFor="nd-name">Enter your name (dealer / firm)</label>
            <input id="nd-name" className="in" autoComplete="organization" maxLength={80} value={nd.name} onChange={(e) => setNd({ ...nd, name: e.target.value })} />
            <label htmlFor="nd-mobile">Mobile number</label>
            <input id="nd-mobile" className="in" type="tel" inputMode="numeric" autoComplete="tel" maxLength={14} placeholder="10-digit mobile" value={nd.mobile} onChange={(e) => setNd({ ...nd, mobile: e.target.value })} />
            <label htmlFor="nd-city">City (optional)</label>
            <input id="nd-city" className="in" autoComplete="address-level2" maxLength={60} value={nd.city} onChange={(e) => setNd({ ...nd, city: e.target.value })} />
            <p className="note">Switchon will add you to the dealer list.</p>
          </div>
        )}
        </div>
        {lines.length ? (
          <table className="rows"><tbody>
            {lines.map((l) => (
              <tr key={l.code}>
                <td>{l.desc}<br /><span className="meta">{l.code} · {l.qty} × {inr(l.rate)}</span></td>
                <td className="n">{inr(l.qty * l.rate)}</td>
              </tr>
            ))}
          </tbody></table>
        ) : (
          <p className="empty">No items yet. Add quantities to the parts on the list.</p>
        )}
        <div className="tot">
          <span>Items / pieces</span><span>{t.items} / {t.pcs}</span>
          <span>Value at DP</span><span>{inr(t.dp)}</span>
          <span className="s">Scheme savings</span><span className="s">{inr(t.dp - t.grand)}</span>
          <span className="g">Grand total</span><span className="g">{inr(t.grand)}</span>
        </div>
        {!placed && (
        <div className="filepick">
          <label className="b sm" style={{ margin: 0 }}>
            <input type="file" accept="image/*" hidden onChange={(e) => { setShot(e.target.files?.[0] ?? null); e.target.value = ""; }} />
            {shot ? "Change screenshot" : "Add payment screenshot (optional)"}
          </label>
          {shot && <><span className="meta">{shot.name}</span><button type="button" className="b sm x" onClick={() => setShot(null)}>Remove</button></>}
        </div>
        )}
        <div className="msg" role="alert">{err || (placed && !t.items ? "" : why)}</div>
        {placed ? (
          <div className="done" id="sent" role="status">
            <b>Order {placed.order.no} is placed.</b>
            <p className="note" style={{ marginTop: 4 }}>Switchon has it now. Also send it on WhatsApp so it reaches the team at once.</p>
            <a className="btn wa" href={waHref} target="_blank" rel="noopener">Send {placed.order.no} on WhatsApp</a>
            {proofIds.length > 0 && <p className="note">A link to your payment screenshot is added to the WhatsApp message.</p>}
            <PaymentDetails payment={payment} amount={placed.order.totals.grand} orderNo={placed.order.no} />
            {shotMsg && <p className="msg">{shotMsg}</p>}
            <ProofUpload key={placed.order.id} orderId={placed.order.id} token={token} proofs={placed.order.proofs} onAttached={(p) => setProofIds(p.map((x) => x.id))} />
          </div>
        ) : (
          <>
        <button className="btn wa" type="button" disabled={!!why || busy} onClick={place}>
          {busy ? "Placing order…" : "Place order"}
        </button>
        <button
          className="btn ghost"
          type="button"
          onClick={() => {
            if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; }
            setArmed(false); setQ({}); setBad({});
          }}
        >
          {armed ? "Tap again to clear everything" : "Clear all quantities"}
        </button>
          </>
        )}
        {!placed && <PaymentDetails payment={payment} amount={t.grand || undefined} />}
        <p className="note">
          The order is saved with {business} and you get an order number. Then send it on WhatsApp ({waShow}).
          {priceDate && <> Price list of {priceDate}.</>} Switchon checks rates before confirming the order.
        </p>
      </aside>
    </main>
  );
}
