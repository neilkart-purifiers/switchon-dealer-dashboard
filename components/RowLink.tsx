"use client";
import { useRouter } from "next/navigation";

/** A table row you can tap anywhere on (the order number inside stays a real link for keyboards). */
export default function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();
  return <tr className="click" onClick={() => router.push(href)}>{children}</tr>;
}
