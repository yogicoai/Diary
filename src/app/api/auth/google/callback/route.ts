// 구글 로그인 돌아오기: code → id_token 확인 → 회원 만들기/찾기 → 세션 쿠키

import { createRemoteJWKSet, jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import { googleOn } from "@/lib/server/beta";
import { authOrigin, failOAuth, finishOAuth, readOAuth } from "@/lib/server/oauth";

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export async function GET(req: NextRequest) {
  const back = readOAuth(req);
  if (!googleOn()) return failOAuth(req, "no_google", back.next);
  if (back.error !== undefined) return failOAuth(req, back.error, back.next);

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: back.code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${authOrigin(req)}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(8_000),
    });
    const { id_token, error } = (await tokenRes.json()) as { id_token?: string; error?: string };
    if (!tokenRes.ok || !id_token) {
      console.error("[google] token", tokenRes.status, error); // invalid_client = 시크릿이 다름, redirect_uri_mismatch = 콘솔에 주소 등록 안 됨
      return failOAuth(req, "token", back.next);
    }

    const { payload } = await jwtVerify(id_token, GOOGLE_JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: process.env.GOOGLE_CLIENT_ID!,
    });
    if (!payload.sub || typeof payload.email !== "string" || payload.email_verified === false) return failOAuth(req, "email", back.next);

    return await finishOAuth(req, { sub: `google:${payload.sub}`, email: payload.email, name: String(payload.given_name || payload.name || "") }, back.next);
  } catch (e) {
    console.error("[google]", e instanceof Error ? e.message : e);
    return failOAuth(req, "server", back.next);
  }
}
