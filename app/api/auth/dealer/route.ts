import { db } from "@/lib/store";
import { checkPin, mobileMatches, pinVersion, setSession } from "@/lib/auth";
import { body, clearFailures, fail, noteFailure, ok, throttled } from "@/lib/http";

export async function POST(req: Request) {
  const { mobile = "", pin = "" } = await body<{ mobile: string; pin: string }>(req);
  const key = "d:" + String(mobile).replace(/\D/g, "").slice(-10);
  if (throttled(key)) return fail(429, "Too many wrong tries. Wait 15 minutes, or ask Switchon for your PIN.");
  const cfg = await db().getConfig();
  const matches = cfg.dealers.filter((d) => d.active && mobileMatches(d.mobile, String(mobile)));
  for (const d of matches) {
    if (await checkPin(String(pin), d.pinHash)) {
      clearFailures(key);
      await setSession({ role: "dealer", id: d.id, pv: pinVersion(d.pinHash) }, 90);
      return ok({ name: d.name });
    }
  }
  noteFailure(key);
  if (!matches.length) return fail(401, "This mobile number is not on the dealer list. Ask Switchon to add it.");
  if (!matches.some((d) => d.pinHash)) return fail(401, "No PIN has been set for this number yet. Ask Switchon for your PIN.");
  return fail(401, "Wrong PIN. Try again.");
}
