// 구글 로그인 시작: 구글 동의 화면으로 보낸다 (GOOGLE_CLIENT_ID·GOOGLE_CLIENT_SECRET 필요)

import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import { googleOn } from "@/lib/server/beta";
import { authOrigin, failOAuth, startOAuth } from "@/lib/server/oauth";

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!googleOn()) return failOAuth(req, "no_google", next);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${authOrigin(req)}/api/auth/google/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("prompt", "select_account");
  return startOAuth(url, next);
}
