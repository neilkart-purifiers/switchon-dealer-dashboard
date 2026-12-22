import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";

export async function POST(req: Request) {
  await clearSession();
  const to = new URL(req.url).searchParams.get("to") === "admin" ? "/admin/login" : "/login";
  return NextResponse.redirect(new URL(to, req.url), 303);
}
