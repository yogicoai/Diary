"use client";

// 담임 선생님 시스템 (11-19 사용자: "담임 선생님 시스템 — 목소리·얼굴, 반마다 담임, 성격이 다르게"):
// - TeacherByline: 답장 위에 답장한 선생님 얼굴·이름 (+ 선생님 목소리로 듣기)
// - TeacherVoice: 답장 한 줄을 그 선생님 목소리로 (개발 서버 + Typecast 키일 때만, lib/business.ts TEACHER_VOICE)
// - TeacherSheet: 선생님 고르기 (내 담임 · 우리 반 담임)

import { useEffect, useRef, useState } from "react";
import { getTeacherVoice, teacherVoiceOn } from "@/lib/readAloud";
import { TEACHERS, teacherById, teacherFace, type TeacherId } from "@/lib/teachers";
import Sheet from "./Sheet";

const SORRY: Record<string, string> = {
  too_many: "목이 조금 쉬었대요. 잠시 뒤에 다시 들어요",
  month_limit: "이번 달 목소리를 다 썼어요",
  credits: "이번 달 목소리를 다 썼어요",
};

/** 답장 한 줄을 그 선생님 목소리로. 서버에 목소리가 없으면 아무것도 안 보인다 */
export function TeacherVoice({ teacher, line }: { teacher: TeacherId; line: string }) {
  const [on, setOn] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setState("idle");
  };

  useEffect(() => {
    let alive = true;
    void teacherVoiceOn().then((v) => alive && setOn(v));
    return () => {
      alive = false;
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  if (!on || !line.trim()) return null;

  const play = async () => {
    if (state !== "idle") return stop();
    setMsg(null);
    setState("loading");
    try {
      const blob = await getTeacherVoice(teacher, line);
      const u = URL.createObjectURL(blob);
      const a = new Audio(u);
      url.current = u;
      audio.current = a;
      a.onended = stop;
      await a.play();
      setState("playing");
    } catch (e) {
      stop();
      setMsg(SORRY[(e as Error).message] ?? "목소리를 못 불러왔어요");
    }
  };

  return (
    <>
      <button type="button" className={`t-voice ${state}`} onClick={() => void play()} aria-pressed={state === "playing"}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {state === "playing" ? (
            <path d="M8 6.5v11M16 6.5v11" />
          ) : (
            <>
              <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
              <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
            </>
          )}
        </svg>
        {state === "loading" ? "부르는 중" : state === "playing" ? "그만" : "목소리로 듣기"}
      </button>
      {msg && (
        <span className="t-voice-msg" role="status">
          {msg}
        </span>
      )}
    </>
  );
}

/** 답장 위: 답장한 선생님 얼굴 + 이름. line 을 주면 목소리로 듣기 단추도 */
export function TeacherByline({ id, line, note }: { id?: string | null; line?: string; note?: string }) {
  const t = teacherById(id);
  return (
    <div className="t-by">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="t-face" src={teacherFace(t.id, true)} alt="" width={44} height={44} />
      <span className="t-name">
        {t.name}
        {note && <small>{note}</small>}
      </span>
      {line && <TeacherVoice teacher={t.id} line={line} />}
    </div>
  );
}

/** 선생님 고르기: 얼굴 · 이름 · 한 줄 소개 · 답장 예시 */
export function TeacherSheet({
  open,
  onClose,
  value,
  onPick,
  title,
  desc,
}: {
  open: boolean;
  onClose: () => void;
  value: string | null;
  onPick: (id: TeacherId) => void;
  title: string;
  desc: string;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <h2>{title}</h2>
      <p>{desc}</p>
      <div className="t-grid" role="radiogroup" aria-label={title}>
        {TEACHERS.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={value === t.id} className="t-card" onClick={() => onPick(t.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="t-card-face" src={teacherFace(t.id)} alt="" />
            <b>{t.name}</b>
            <small>{t.tag}</small>
            <span className="t-card-sample">{t.sample}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
