import Link from "next/link";
import OrderAgain from "@/components/OrderAgain";
import PaymentDetails from "@/components/PaymentDetails";
import ProofUpload from "@/components/ProofUpload";
import { paymentView } from "@/lib/views";
import { requireDealerPage } from "@/lib/auth";
import { db } from "@/lib/store";
import { fmtDateTime, inr, STATUS_LABEL } from "@/lib/pricing";

export default async function MyOrders() {
  const d = await requireDealerPage();
  const orders = await db().listOrders({ dealerId: d.id });
  const payment = paymentView(await db().getConfig());
  return (
    <main className="wrap">
      <h2>My orders</h2>
      {!orders.length && <p className="empty">No orders yet. <Link href="/order">Place your first order</Link>.</p>}
      <div className="list">
        {orders.map((o) => (
          <details key={o.id} className="panel">
            <summary style={{ cursor: "pointer", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <b>{o.no}</b>
              <span className={"badge " + o.status}>{STATUS_LABEL[o.status]}</span>
              <span className="meta">{fmtDateTime(o.createdAt)}</span>
              {o.proofs?.length ? <span className="badge dispatched">Payment screenshot sent</span> : null}
              <b style={{ marginLeft: "auto" }}>{inr(o.totals.grand)}</b>
            </summary>
            <table className="rows"><tbody>
              {o.items.map((it) => (
                <tr key={it.code}>
                  <td>{it.desc}<br /><span className="meta">{it.code} · {it.qty} × {inr(it.rate)}</span></td>
                  <td className="n">{inr(it.qty * it.rate)}</td>
                </tr>
              ))}
            </tbody></table>
            <p className="meta">Value at DP {inr(o.totals.dp)} · Scheme savings <span className="sv">{inr(o.totals.dp - o.totals.grand)}</span></p>
            <div className="tools" style={{ marginTop: 8 }}>
              <OrderAgain items={o.items.map((it) => [it.code, it.qty])} />
              {o.status !== "cancelled" && <PaymentDetails payment={payment} amount={o.totals.grand} orderNo={o.no} className="b" />}
            </div>
            {o.status !== "cancelled" && <ProofUpload orderId={o.id} proofs={o.proofs} />}
          </details>
        ))}
      </div>
    </main>
  );
}
