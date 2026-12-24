import { NextResponse } from "next/server";
import { consumeVerificationToken } from "@/lib/auth/email-verification";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/login?verification=invalid", request.url), 302);
  }

  const consumed = await consumeVerificationToken(token);

  if (!consumed) {
    return NextResponse.redirect(new URL("/login?verification=invalid", request.url), 302);
  }

  return NextResponse.redirect(new URL("/login?verified=1", request.url), 302);
}
