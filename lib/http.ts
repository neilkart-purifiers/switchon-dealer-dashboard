import { NextResponse } from "next/server";

export const ok = (data: unknown = { ok: true }) => NextResponse.json(data);
export const fail = (status: number, error: string, extra: object = {}) => NextResponse.json({ error, ...extra }, { status });

export async function body<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>;
  } catch {
    return {};
  }
}

/* Very small login throttle: 8 wrong tries per key per 15 minutes, per server instance. */
const tries = new Map<string, { n: number; until: number }>();
export function throttled(key: string) {
  const t = tries.get(key);
  return !!t && t.n >= 8 && t.until > Date.now();
}
export function noteFailure(key: string) {
  const t = tries.get(key);
  if (!t || t.until < Date.now()) tries.set(key, { n: 1, until: Date.now() + 15 * 60_000 });
  else t.n++;
}
export const clearFailures = (key: string) => tries.delete(key);
