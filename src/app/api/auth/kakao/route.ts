// 카카오 로그인 시작 (12-30 사용자: "카카오톡이랑 연결할게"): 카카오 로그인 화면으로 보낸다 (KAKAO_REST_API_KEY·KAKAO_CLIENT_SECRET 필요).
// scope 는 적지 않는다 → 카카오 개발자 콘솔의 동의항목(닉네임)만 묻는다. 이메일은 비즈 앱만 받을 수 있고 우리는 안 쓴다.

import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import { kakaoOn } from "@/lib/server/beta";
import { authOrigin, failOAuth, startOAuth } from "@/lib/server/oauth";

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!kakaoOn()) return failOAuth(req, "no_kakao", next);
  const url = new URL("https://kauth.kakao.com/oauth/authorize");
  url.searchParams.set("client_id", process.env.KAKAO_REST_API_KEY!);
  url.searchParams.set("redirect_uri", `${authOrigin(req)}/api/auth/kakao/callback`);
  url.searchParams.set("response_type", "code");
  return startOAuth(url, next);
}
