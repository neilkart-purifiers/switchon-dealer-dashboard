"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm({ kind }: { kind: "admin" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const f = new FormData(e.currentTarget);
    const r = await fetch("/api/auth/" + kind, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(f)),
    }).catch(() => null);
    if (r?.ok) {
      router.replace(kind === "admin" ? "/admin" : "/order");
      router.refresh();
      return;
    }
    setErr((r && (await r.json().catch(() => ({}))).error) || "Could not reach the server. Check your internet.");
    setBusy(false);
  }

  return (
    <form className="f" onSubmit={submit}>
      <label htmlFor="password">Admin password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required />
      <div className="msg" role="alert">{err}</div>
      <button className="btn pri" disabled={busy}>{busy ? "Checking…" : "Log in"}</button>
    </form>
  );
}
