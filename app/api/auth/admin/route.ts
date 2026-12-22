import { checkAdminPassword, setSession } from "@/lib/auth";
import { body, clearFailures, fail, noteFailure, ok, throttled } from "@/lib/http";

export async function POST(req: Request) {
  const { password = "" } = await body<{ password: string }>(req);
  if (throttled("admin")) return fail(429, "Too many wrong tries. Wait 15 minutes.");
  if (!(await checkAdminPassword(String(password)))) {
    noteFailure("admin");
    return fail(401, "Wrong password.");
  }
  clearFailures("admin");
  await setSession({ role: "admin" }, 30);
  return ok();
}
