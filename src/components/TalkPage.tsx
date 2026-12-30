"use client";

// 선생님과 상담하기 (12-30 사용자: "30일 가면 선생님이랑 상담하는 게 생기는 거야"): 한 달 개근상을 받으면 열린다.
// 내 담임(이름표에서 고른 선생님)이 그동안 낸 일기를 기억하고 짧게 이야기한다. 나눈 말은 어디에도 저장하지 않는다.
// 이름은 '상담'이지만 전문 상담이 아니라서, AI 선생님이라는 것과 109 를 늘 같이 보여 준다.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { TEACHER_TALK } from "@/lib/business";
import { useMe } from "@/lib/me";
import { DEFAULT_TEACHER, myTeacher, teacherById, type TeacherId } from "@/lib/teachers";
import { BrandMark } from "./Icons";
import { LoginButtons } from "./LoginBox";
import { TeacherByline } from "./Teachers";

type Said = { by: "me" | "teacher"; text: string };
type Status = { open: boolean; ready: boolean; left: number | null };

const CONSENT_KEY = "chamjal.talkConsent"; // 국외 이전 동의 (상담)

export default function TalkPage() {
  const { me, stats, loading } = useMe();
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  const [consented, setConsented] = useState(false);
  const [teacher, setTeacher] = useState<TeacherId>(DEFAULT_TEACHER);

  useEffect(() => {
    if (!me) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이름표·이 기기에 정한 내 담임과 동의를 읽는다
    setTeacher(myTeacher(me.teacher));
    try {
      setConsented(localStorage.getItem(CONSENT_KEY) === "1");
    } catch {
      /* 못 읽으면 다시 묻는다 */
    }
    api<Status>("/api/talk").then(setStatus, () => setFailed(true));
  }, [me]);

  const agree = () => {
    try {
      localStorage.setItem(CONSENT_KEY, "1");
    } catch {
      /* 저장 못 하면 다음에 다시 묻는다 */
    }
    setConsented(true);
  };

  return (
    <main className="app">
      <header className="topbar">
        <Link href="/?cover=1" className="brand">
          <BrandMark className="brand-mark" />
          <span>
            <span className="brand-name">선생님과 상담하기</span>
            <span className="brand-sub">방과 후에 둘이서</span>
          </span>
        </Link>
      </header>

      {loading || (me && !status && !failed) ? (
        <div className="empty">…</div>
      ) : !me ? (
        <div className="empty" style={{ textAlign: "left" }}>
          <p style={{ margin: 0, textAlign: "center" }}>이름표가 있어야 선생님이 알아봐요</p>
          <LoginButtons next="/talk" />
        </div>
      ) : !status ? (
        <div className="empty">지금은 교무실 문이 닫혀 있어요. 잠시 뒤에 다시 와 주세요.</div>
      ) : !status.open ? (
        <Locked streak={stats?.streak ?? 0} teacher={teacher} />
      ) : !status.ready ? (
        <div className="empty">선생님이 아직 출근 전이에요. 잠시 뒤에 다시 와 주세요.</div>
      ) : !consented ? (
        <Consent teacher={teacher} onYes={agree} />
      ) : (
        <Talk teacher={teacher} left={status.left} />
      )}
    </main>
  );
}

function Locked({ streak, teacher }: { streak: number; teacher: TeacherId }) {
  const n = Math.min(streak, TEACHER_TALK.days);
  return (
    <section className="talk-card">
      <TeacherByline id={teacher} note="기다리고 있을게요" />
      <p>
        {TEACHER_TALK.days}일 동안 하루도 안 빠지고 일기를 쓰면 열려요. 한 달 개근상과 같이 받는 보너스예요. 그동안 쓴 일기를 읽은 선생님과 둘이서
        하루 {TEACHER_TALK.perDay}번까지 이야기할 수 있어요.
      </p>
      <div className="goal">
        <span>
          연속 {n}일 / {TEACHER_TALK.days}일
        </span>
        <span className="goal-bar">
          <span style={{ width: `${(n / TEACHER_TALK.days) * 100}%` }} />
        </span>
      </div>
      <Link href="/" className="btn">
        오늘 일기 쓰러 가기
      </Link>
    </section>
  );
}

function Consent({ teacher, onYes }: { teacher: TeacherId; onYes: () => void }) {
  return (
    <section className="talk-card">
      <TeacherByline id={teacher} note="AI 선생님이에요" />
      <h2>{teacherById(teacher).name}과 이야기할까요?</h2>
      <p>
        이 선생님은 사람이 아니라 AI(Anthropic의 Claude)예요. 이야기를 나누려면 최근 일기 글과 여기서 하는 말이 미국에 있는 Anthropic 서버로
        보내져요. 비밀 일기와 그림은 보내지 않아요.
      </p>
      <p>나눈 이야기는 저장하지 않아서 이 화면을 나가면 사라져요. 마음 편히 수다 떠는 자리이고, 전문 상담이나 진료는 아니에요.</p>
      <div className="btn-row">
        <Link href="/me" className="btn plain">
          다음에 할래요
        </Link>
        <button type="button" className="btn" onClick={onYes}>
          이야기할래요
        </button>
      </div>
      <p className="note">
        보내는 곳: Anthropic, PBC (미국) · 보내는 것: 최근 일기 글(비밀 일기 빼고)과 나눈 말 · 쓰는 곳: 선생님 대답 만들기 · 보내는 때: 말할 때마다
      </p>
    </section>
  );
}

function Talk({ teacher, left: first }: { teacher: TeacherId; left: number | null }) {
  const [said, setSaid] = useState<Said[]>([]);
  const [text, setText] = useState("");
  const [left, setLeft] = useState(first); // null = 개발 서버 (안 센다)
  const [busy, setBusy] = useState(false);
  const [care, setCare] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (said.length) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [said, busy]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const mine = text.trim();
    if (!mine || busy) return;
    const next: Said[] = [...said, { by: "me", text: mine }];
    setSaid(next);
    setText("");
    setError(null);
    setBusy(true);
    try {
      const r = await api<{ line: string; care: boolean; left: number | null }>("/api/talk", { method: "POST", json: { teacher, said: next.slice(-19) } });
      setSaid([...next, { by: "teacher", text: r.line }]);
      setLeft(r.left);
      if (r.care) setCare(true);
    } catch (x) {
      // 못 들은 말은 입력칸에 돌려준다
      setSaid(said);
      setText(mine);
      if (x instanceof ApiError && x.code === "used") setLeft(0);
      setError(x instanceof ApiError ? x.message : "말이 잘 안 들렸어요. 다시 말해 주세요");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="talk-card" aria-label="선생님과 나눈 이야기">
        <TeacherByline id={teacher} note="AI 선생님이에요" />
        <ol className="talk-list" aria-live="polite">
          <li className="talk-t">{teacherById(teacher).hello}</li>
          {said.map((s, i) => (
            <li key={i} className={s.by === "me" ? "talk-me" : "talk-t"}>
              {s.text}
            </li>
          ))}
          {busy && (
            <li className="talk-t" aria-label="선생님이 생각하는 중">
              <span className="dots" />
            </li>
          )}
        </ol>
        {care && (
          <p className="care-note">
            마음이 많이 힘들면 혼자 견디지 말고 <a href="tel:109">109</a>(자살예방 상담전화, 24시간)에 전화해 주세요.
          </p>
        )}
        {error && <p className="form-error">{error}</p>}
        {left === 0 ? (
          <p className="talk-end">오늘 이야기는 여기까지예요. 내일 또 이야기해요!</p>
        ) : (
          <form className="talk-form" onSubmit={(e) => void send(e)}>
            <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="요즘 있었던 일을 말해 볼까요?" aria-label="선생님께 할 말" autoComplete="off" />
            <button type="submit" disabled={busy || !text.trim()}>
              말하기
            </button>
          </form>
        )}
        <div ref={end} className="talk-bottom" />
      </section>
      <p className="note">
        {left === null ? "개발 서버라 몇 번이든 말할 수 있어요" : left > 0 ? `오늘 ${left}번 더 말할 수 있어요` : "내일 다시 열려요"} · 나눈 이야기는 저장하지 않아서
        화면을 나가면 사라져요. AI 가 하는 말이라 틀릴 수 있고, 전문 상담이 아니에요. 많이 힘들 땐 <a href="tel:109">109</a>(24시간)로 전화해 주세요.
      </p>
    </>
  );
}
