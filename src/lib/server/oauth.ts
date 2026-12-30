// 구글·카카오 로그인이 같이 쓰는 것: state 쿠키(다른 사이트가 로그인 결과를 끼워 넣지 못하게) → 돌아오면 확인 → 회원 찾기/만들기 → 세션

import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import { setSession, upsertUser } from "./session";

const COOKIE = "cj_oauth";

/** 구글·카카오에 등록한 리디렉션 주소의 앞부분 (AUTH_URL 로 고정할 수 있다) */
export function authOrigin(req: NextRequest): string {
  return (process.env.AUTH_URL || req.nextUrl.origin).replace(/\/$/, "");
}

/** 시작: state 와 돌아갈 주소를 쿠키에 적고 구글·카카오 로그인 화면으로 */
export function startOAuth(url: URL, next: string): NextResponse {
  const state = crypto.randomBytes(16).toString("hex");
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}

/** 돌아왔을 때: 우리가 보낸 사람이 맞으면 code, 아니면 error (LoginPage 의 ERRORS) */
export function readOAuth(req: NextRequest): { next: string; code: string; error?: undefined } | { next: string; error: string } {
  const q = req.nextUrl.searchParams;
  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(req.cookies.get(COOKIE)?.value ?? "{}") ?? {};
  } catch {
    /* 쿠키가 깨졌으면 아래에서 실패 처리 */
  }
  const next = safeNext(saved.next);
  if (q.get("error") === "access_denied") return { next, error: "cancel" };
  const code = q.get("code");
  const state = q.get("state");
  return code && state && state === saved.state ? { next, code } : { next, error: "state" };
}

/** 실패: 로그인 화면으로 (다시 하면 가려던 곳으로 가게 next 를 그대로) */
export function failOAuth(req: NextRequest, error: string, next: string): NextResponse {
  const url = new URL("/login", authOrigin(req));
  url.searchParams.set("error", error);
  url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

/** 성공: 회원을 찾거나 만들고, 로그인한 채로 가려던 곳으로. sub = "google:…" · "kakao:…" */
export async function finishOAuth(req: NextRequest, who: { sub: string; email: string; name: string }, next: string): Promise<NextResponse> {
  const user = await upsertUser(who.sub, who.email, who.name);
  const res = NextResponse.redirect(new URL(next, authOrigin(req)));
  await setSession(res, user._id.toHexString());
  res.cookies.set(COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
