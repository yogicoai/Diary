/** 로그인 뒤 돌아갈 주소: 이 사이트 안의 경로만. "//다른곳"·"/\다른곳"처럼 브라우저가 다른 사이트로 읽는 모양도 막는다 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw?.startsWith("/")) return "/me";
  try {
    const u = new URL(raw.slice(0, 200), "http://here.invalid");
    if (u.origin === "http://here.invalid" && !u.pathname.startsWith("//")) return u.pathname + u.search + u.hash;
  } catch {
    /* 주소가 아니면 나 화면으로 */
  }
  return "/me";
}
