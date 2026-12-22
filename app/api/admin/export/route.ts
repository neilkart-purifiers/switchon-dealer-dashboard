import { db } from "@/lib/store";
import { adminOrNull } from "@/lib/auth";
import { fail } from "@/lib/http";
import { fmtDateTime, STATUS_LABEL } from "@/lib/pricing";

/** All order lines as CSV (opens in Excel). */
export async function GET() {
  if (!(await adminOrNull())) return fail(401, "Please log in again.");
  const orders = await db().listOrders();
  const q = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows = [["Order No", "Date", "Status", "Dealer", "City", "Mobile", "Part Type", "Material Code", "Material Description", "DP", "Qty", "Final Rate", "Amount"]];
  for (const o of orders)
    for (const it of o.items)
      rows.push([o.no, fmtDateTime(o.createdAt), STATUS_LABEL[o.status], o.dealer.name, o.dealer.city, o.dealer.mobile, it.type, it.code, it.desc, String(it.dp), String(it.qty), String(it.rate), String(Math.round(it.qty * it.rate * 100) / 100)]);
  const csv = "﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="switchon-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
