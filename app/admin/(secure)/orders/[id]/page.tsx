import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { dealerWa, fmtDate, fmtDateTime, inr, orderText, waLink } from "@/lib/pricing";
import StatusControl from "@/components/StatusControl";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await db().getOrder(Number(id));
  if (!o) notFound();
  const cfg = await db().getConfig();
  const dwa = dealerWa(o.dealer.mobile);
  const reply = `Hello ${o.dealer.name}, your Switchon order ${o.no} dated ${fmtDate(o.createdAt)} for ${inr(o.totals.grand)} is `;
  return (
    <main className="wrap">
      <p className="noprint"><Link href="/admin">← All orders</Link></p>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", alignItems: "start" }}>
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>Order {o.no}</h2>
          <dl className="kv">
            <dt>Dealer</dt><dd>{o.dealer.name}</dd>
            <dt>City</dt><dd>{o.dealer.city || "—"}</dd>
            <dt>Mobile</dt><dd>{o.dealer.mobile || "—"}</dd>
            <dt>Placed</dt><dd>{fmtDateTime(o.createdAt)}</dd>
            {o.priceDate && <><dt>Price list</dt><dd>{fmtDate(o.priceDate)}</dd></>}
          </dl>
          <div className="noprint">
            <StatusControl id={o.id} status={o.status} />
            <div className="tools" style={{ marginTop: 12 }}>
              {dwa && <a className="b" target="_blank" rel="noopener" href={waLink(dwa, reply + "confirmed.")}>WhatsApp dealer: confirmed</a>}
              {dwa && <a className="b" target="_blank" rel="noopener" href={waLink(dwa, reply + "dispatched.")}>WhatsApp dealer: dispatched</a>}
              <a className="b" target="_blank" rel="noopener" href={waLink(cfg.wa, orderText(o, cfg.business))}>Forward order on WhatsApp</a>
            </div>
          </div>
        </section>
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>Payment screenshots</h2>
          {o.proofs?.length ? (
            <div className="thumbs">
              {o.proofs.map((p) => (
                <a key={p.id} href={"/api/files/" + p.id} target="_blank" rel="noopener" title={fmtDateTime(p.at)}>
                  <img src={"/api/files/" + p.id} alt={"Payment screenshot sent " + fmtDateTime(p.at)} style={{ width: 140, height: 190 }} />
                </a>
              ))}
            </div>
          ) : (
            <p className="empty">The dealer has not attached a payment screenshot.</p>
          )}
        </section>
        <section className="panel scroll">
          <table className="t">
            <thead><tr><th>#</th><th>Material</th><th className="n">DP</th><th className="n">Qty</th><th className="n">Rate</th><th className="n">Amount</th></tr></thead>
            <tbody>
              {o.items.map((it, k) => (
                <tr key={it.code}>
                  <td>{k + 1}</td>
                  <td>{it.desc}<div className="meta">{it.type} · {it.code}</div></td>
                  <td className="n">{inr(it.dp)}</td>
                  <td className="n">{it.qty}</td>
                  <td className="n">{inr(it.rate)}{it.rate < it.dp && <div className="sv" style={{ fontSize: 12 }}>scheme</div>}</td>
                  <td className="n"><b>{inr(it.qty * it.rate)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tot" style={{ maxWidth: 360, marginLeft: "auto" }}>
            <span>Items / pieces</span><span>{o.totals.items} / {o.totals.pcs}</span>
            <span>Value at DP</span><span>{inr(o.totals.dp)}</span>
            <span className="s">Scheme savings</span><span className="s">{inr(o.totals.dp - o.totals.grand)}</span>
            <span className="g">Grand total</span><span className="g">{inr(o.totals.grand)}</span>
          </div>
        </section>
      </div>
    </main>
  );
}
