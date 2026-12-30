"use client";

// 일기장 로그인: 카카오·구글 (11-09 "구글로만" → 12-30 사용자 "카카오톡이랑 연결할게"). 키가 있는 것만 보인다 (lib/server/beta.ts).
// 카카오로 만든 이름표와 구글로 만든 이름표는 서로 다른 일기장이라, 지난번에 들어온 단추에 표시를 해 준다.
// 아이디 로그인은 선생님(fe·yogico) 전용이라 교무실(/admin) 들어가는 곳에만 있다.
// 키가 하나도 없는 동안엔 "회원가입은 곧 카카오로 연결돼요"만 알려 준다 (12-30 사용자 "카카오로 연결할 거다 정도만").
// 베타 서버(BETA=1): 카카오·구글 키가 하나도 없는 동안만 "이름만 적고 시작하기". 예제 일기장 둘러보기는 베타 내내 (베타 끝나면 사라짐)

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { lastLogin, useMe } from "@/lib/me";
import Sheet from "./Sheet";

// 구글은 앱 안의 작은 브라우저(카카오톡·인스타그램·페이스북 등)에서 로그인을 막는다 (403 disallowed_useragent)
const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|; wv\)/i;

/** 로그인 버튼 묶음 (카카오·구글 + 개발 중엔 개발용 로그인 / 베타 서버엔 둘러보기) */
export function LoginButtons({ next }: { next: string }) {
  const { flags } = useMe();
  const [name, setName] = useState("");
  const [inApp, setInApp] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 종류와 지난 로그인은 이 기기에서만 안다
    setInApp(IN_APP.test(navigator.userAgent));
    setLast(lastLogin());
  }, []);

  const beta = !!flags?.beta;
  const kakao = !flags || flags.kakao;
  const google = !flags || flags.google;
  const none = !kakao && !google; // 키가 하나도 없음 → 베타는 이름만 적고, 개발 서버는 흐린 카카오 단추로 자리만 보여 준다
  const q = `?next=${encodeURIComponent(next)}`;
  const got = [kakao && "카카오에서는 닉네임만", google && "구글에서는 이름과 이메일만"].filter(Boolean).join(", ");

  return (
    <div className="login-box">
      {beta && none && <BetaLogin next={next} />}
      {(kakao || (none && !beta)) && (
        <SocialButton kind="kakao" href={`/api/auth/kakao${q}`} off={!kakao} last={last === "kakao"} />
      )}
      {google && (
        <SocialButton kind="google" href={`/api/auth/google${q}`} off={inApp} last={last === "google"} />
      )}
      {google && inApp && (
        <p className="note">
          카카오톡이나 인스타그램 안에서는 구글 로그인이 막혀 있어요. 크롬·사파리로 열어 주세요{flags?.kakao ? ". 카카오 로그인은 여기서도 돼요" : ""}.
        </p>
      )}
      {/* 만 14세 미만은 보호자 동의가 필요해서 받지 않는다 (이름표 생년월일에서도 막는다) */}
      <p className="note login-age">만 14살 이상만 가입할 수 있어요 · {none ? "회원가입은 곧 카카오로 연결돼요" : `${got} 받아요`}</p>
      {beta && <BetaLook />}
      {!beta && flags?.devLogin && (
        <form
          className="dev-login"
          onSubmit={(e) => {
            e.preventDefault();
            // 쿠키를 받으려면 API 주소로 통째로 이동해야 한다
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.href = `/api/auth/dev?name=${encodeURIComponent(name || "시험")}&next=${encodeURIComponent(next)}`;
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="개발용 이름" aria-label="개발용 이름" />
          <button type="submit" className="btn plain">
            개발용 로그인
          </button>
        </form>
      )}
    </div>
  );
}

/** 카카오·구글 단추. 카카오는 공식 단추 규칙(바탕 #FEE500 · 검정 말풍선 · 글자 85% · 모서리 12px · "카카오 로그인")을 지킨다 */
function SocialButton({ kind, href, off, last }: { kind: "kakao" | "google"; href: string; off: boolean; last: boolean }) {
  return (
    <a className={`btn social ${kind}${off ? " off" : ""}`} href={href} aria-disabled={off || undefined} onClick={(e) => off && e.preventDefault()}>
      {kind === "kakao" ? (
        <svg viewBox="0 0 18 18" aria-hidden="true">
          <path d="M9 .6C4.03.6 0 3.71 0 7.55c0 2.39 1.56 4.49 3.93 5.75l-1 3.65c-.09.32.28.58.57.39l4.37-2.89c.37.04.75.06 1.13.06 4.97 0 9-3.12 9-6.96S13.97.6 9 .6Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" />
          <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
          <path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6Z" />
          <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6Z" />
        </svg>
      )}
      {kind === "kakao" ? "카카오 로그인" : "구글 로그인"}
      {last && !off && <span className="login-last">지난번에 여기로</span>}
    </a>
  );
}

/** 베타: 이름만 적고 시작하기 (개발용 로그인) — 카카오·구글 키가 들어오면 사라진다 */
function BetaLogin({ next }: { next: string }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.replace(/[^\p{L}\p{N}]/gu, "");
    if (clean.length < 2 || clean.length > 8) return setError("이름은 띄어쓰기 없이 2~8자로 적어 주세요");
    if (clean.startsWith("데모")) return setError("'데모'로 시작하는 이름은 예제 친구들이 쓰고 있어요");
    // 쿠키를 받으려면 API 주소로 통째로 이동해야 한다
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.href = `/api/auth/dev?name=${encodeURIComponent(clean)}&next=${encodeURIComponent(next)}`;
  };

  return (
    <div className="beta-login">
      <p className="beta-login-h">
        <span className="beta-tag">베타</span>지금은 이름만 적고 들어와요
      </p>
      <form className="dev-login" onSubmit={start}>
        <input
          value={name}
          maxLength={8}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          placeholder="내 이름 (2~8자)"
          aria-label="내 이름"
        />
        <button type="submit" className="btn plain">
          시작하기
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}
      <p className="note">같은 이름을 적으면 같은 일기장이 열려요. 나만 아는 이름으로 적어 주세요. 베타 때 쓴 일기는 정식 출시 때 정리될 수 있어요.</p>
    </div>
  );
}

/** 베타: 예제 일기장 둘러보기 */
function BetaLook() {
  const { me, startDemo } = useMe();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (me) return null;

  const look = async () => {
    setBusy(true);
    setError(null);
    try {
      await startDemo();
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "잠시 문제가 생겼어요");
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="linkish beta-look" onClick={() => void look()} disabled={busy}>
        {busy ? "펼치는 중…" : "예제 일기장 먼저 둘러보기"}
      </button>
      {error && <p className="form-error">{error}</p>}
    </>
  );
}

export function LoginSheet({ open, onClose, next, why }: { open: boolean; onClose: () => void; next: string; why: string }) {
  return (
    <Sheet open={open} onClose={onClose} label="가입하기">
      <h2>이름표를 만들어요</h2>
      <p>{why} 가입하면 일기가 서버에도 보관돼서 휴대폰을 바꿔도 그대로예요.</p>
      <LoginButtons next={next} />
    </Sheet>
  );
}
