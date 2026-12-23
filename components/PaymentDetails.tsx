"use client";
import { useRef, useState } from "react";
import { inr } from "@/lib/pricing";
import type { PaymentView } from "@/lib/views";

/** "Payment details" button: opens the UPI scanner and bank details only when the dealer asks for them. */
export default function PaymentDetails({ payment: p, amount, orderNo, className = "btn ghost" }: { payment: PaymentView; amount?: number; orderNo?: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState("");
  const copy = async (label: string, v: string) => {
    try { await navigator.clipboard.writeText(v); setCopied(label); setTimeout(() => setCopied(""), 2000); } catch {}
  };
  // only the UPI ID and name: no amount or note, because apps often block links that pre-fill an amount for a business account
  const upiLink = p.upi ? "upi://pay?" + new URLSearchParams({ pa: p.upi, pn: p.name, cu: "INR" }).toString() : "";
  const rows: [string, string][] = [["Account name", p.name], ["Bank", p.bank], ["Account no.", p.account], ["IFSC", p.ifsc], ["Account type", p.accountType]];
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>Payment details (UPI / bank)</button>
      <dialog ref={ref} className="paydlg" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="paybox">
          <div className="payhd">
            <h2>Pay {p.name}</h2>
            <button type="button" className="b sm" onClick={() => ref.current?.close()} aria-label="Close">Close</button>
          </div>
          {amount ? <p className="payamt">Amount{orderNo ? ` for ${orderNo}` : ""}: <b>{inr(amount)}</b></p> : null}
          {p.qrUrl ? (
            <img className="qr" src={p.qrUrl} alt="UPI scanner for payment" />
          ) : (
            <div className="qr none">UPI scanner not added yet. Please pay by bank transfer below.</div>
          )}
          {p.upi && (
            <div className="kvrow">
              <span>UPI ID</span><b>{p.upi}</b>
              <button type="button" className="b sm" onClick={() => copy("upi", p.upi)}>{copied === "upi" ? "Copied" : "Copy"}</button>
            </div>
          )}
          {upiLink && (
            <>
              <a className="btn wa" href={upiLink}>Pay via UPI app</a>
              <p className="note">Opens your UPI app with Switchon as the payee. Type the amount{amount ? <> (<b>{inr(amount)}</b>)</> : ""} and pay. If nothing opens, scan the scanner above or use the bank details.</p>
            </>
          )}
          <h3>Bank transfer</h3>
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div className="kvrow" key={k}>
              <span>{k}</span><b>{v}</b>
              {(k === "Account no." || k === "IFSC") && <button type="button" className="b sm" onClick={() => copy(k, v)}>{copied === k ? "Copied" : "Copy"}</button>}
            </div>
          ))}
          <p className="note">After paying, attach the payment screenshot to your order (optional). Payment is not required to place an order.</p>
        </div>
      </dialog>
    </>
  );
}
