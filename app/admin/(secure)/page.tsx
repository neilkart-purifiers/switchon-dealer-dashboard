import Link from "next/link";
import { db } from "@/lib/store";
import { fmtDateTime, inr, STATUS_LABEL } from "@/lib/pricing";
import type { OrderStatus } from "@/lib/types";
import RowLink from "@/components/RowLink";

const FILTERS: [string, string][] = [["", "All"], ["new", "New"], ["confirmed", "Confirmed"], ["dispatched", "Dispatched"], ["cancelled", "Cancelled"]];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const valid = FILTERS.some(([k]) => k === status) ? status : "";
  const orders = await db().listOrders(valid ? { status: valid as OrderStatus } : {});
  const all = valid ? await db().listOrders() : orders;
  const newCount = all.filter((o) => o.status === "new").length;
  const today = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  const todays = all.filter((o) => new Date(o.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) === today && o.status !== "cancelled");

  return (
    <main className="wrap">
      <div className="tools" style={{ marginTop: 6 }}>
        <div>
          <h2 style={{ margin: 0 }}>Orders</h2>
          <p className="hint" style={{ margin: 0 }}>
            {newCount} new to confirm · today {todays.length} orders worth {inr(todays.reduce((s, o) => s + o.totals.grand, 0))}
          </p>
        </div>
        <a className="b" href="/api/admin/export">Download all (Excel CSV)</a>
      </div>
      <nav className="chips" aria-label="Filter by status">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={k ? "/admin?status=" + k : "/admin"} aria-current={k === valid ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <div className="panel scroll">
        {orders.length ? (
          <table className="t ol">
            <thead><tr><th>Order</th><th>Dealer</th><th className="hm">Date</th><th className="hm">Items</th><th className="n">Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <RowLink key={o.id} href={"/admin/orders/" + o.id}>
                  <td><Link href={"/admin/orders/" + o.id}><b>{o.no}</b></Link></td>
                  <td>{o.dealer.name}<div className="meta">{o.dealer.city}</div></td>
                  <td className="hm">{fmtDateTime(o.createdAt)}</td>
                  <td className="hm">{o.totals.items} items / {o.totals.pcs} pcs</td>
                  <td className="n"><b>{inr(o.totals.grand)}</b></td>
                  <td><span className={"badge " + o.status}>{STATUS_LABEL[o.status]}</span>{o.proofs?.length ? <div className="meta">Payment screenshot</div> : null}</td>
                </RowLink>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">No orders{valid ? " with this status" : " yet"}.</p>
        )}
      </div>
    </main>
  );
}
