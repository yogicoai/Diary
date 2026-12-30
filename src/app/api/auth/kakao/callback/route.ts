// 카카오 로그인 돌아오기: code → 액세스 토큰 → 회원번호·닉네임 → 회원 만들기/찾기 → 세션 쿠키.
// 토큰은 회원번호를 물어보는 데만 쓰고 버린다 (저장하지 않는다).

import type { NextRequest } from "next/server";
import { kakaoOn } from "@/lib/server/beta";
import { authOrigin, failOAuth, finishOAuth, readOAuth } from "@/lib/server/oauth";

const FORM = "application/x-www-form-urlencoded;charset=utf-8";

export async function GET(req: NextRequest) {
  const back = readOAuth(req);
  if (!kakaoOn()) return failOAuth(req, "no_kakao", back.next);
  if (back.error !== undefined) return failOAuth(req, back.error, back.next);

  try {
    const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": FORM },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: process.env.KAKAO_REST_API_KEY!,
        client_secret: process.env.KAKAO_CLIENT_SECRET!,
        redirect_uri: `${authOrigin(req)}/api/auth/kakao/callback`,
        code: back.code,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    const token = (await tokenRes.json()) as { access_token?: string; error_code?: string };
    if (!tokenRes.ok || !token.access_token) {
      console.error("[kakao] token", tokenRes.status, token.error_code); // KOE010 = 클라이언트 시크릿이 다름, KOE320 = 코드가 만료됨
      return failOAuth(req, "token", back.next);
    }

    const meRes = await fetch("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": FORM },
      signal: AbortSignal.timeout(8_000),
    });
    const me = (await meRes.json()) as { id?: number; code?: number; kakao_account?: { profile?: { nickname?: string } } };
    if (!meRes.ok || !me.id) {
      console.error("[kakao] me", meRes.status, me.code);
      return failOAuth(req, "token", back.next);
    }
    return await finishOAuth(req, { sub: `kakao:${me.id}`, email: "", name: me.kakao_account?.profile?.nickname ?? "" }, back.next);
  } catch (e) {
    console.error("[kakao]", e instanceof Error ? e.message : e);
    return failOAuth(req, "server", back.next);
  }
}
