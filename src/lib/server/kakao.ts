// 회원 탈퇴 때 카카오 쪽 연결도 끊는다 (카카오 계정의 '연결된 서비스'에서 이 앱이 사라진다).
// KAKAO_ADMIN_KEY 가 없으면 건너뛴다 — 우리 쪽 정보는 그것과 상관없이 모두 지워진다.

export async function unlinkKakao(sub: string): Promise<void> {
  const key = process.env.KAKAO_ADMIN_KEY;
  if (!key || !sub.startsWith("kakao:")) return;
  try {
    const res = await fetch("https://kapi.kakao.com/v1/user/unlink", {
      method: "POST",
      headers: { Authorization: `KakaoAK ${key}`, "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams({ target_id_type: "user_id", target_id: sub.slice("kakao:".length) }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) console.error("[kakao] unlink", res.status);
  } catch (e) {
    console.error("[kakao] unlink", e instanceof Error ? e.message : e);
  }
}
