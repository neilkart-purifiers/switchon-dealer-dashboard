"use client";
import { useRouter } from "next/navigation";
import { DRAFT_KEY } from "@/lib/draft";

/** Copies an old order's quantities into the order page. Prices are today's, not the old ones. */
export default function OrderAgain({ items }: { items: [string, number][] }) {
  const router = useRouter();
  return (
    <button
      className="b"
      type="button"
      onClick={() => {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(items))); } catch {}
        router.push("/order");
      }}
    >
      Order the same again
    </button>
  );
}
