"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bgImage, defaultBg, isAiPic } from "@/lib/backgrounds";
import type { Stroke } from "@/lib/crayon";
import { koreanDate, todayKey } from "@/lib/date";
import { useMe } from "@/lib/me";
import { stampThump, underlineSwish } from "@/lib/feel";
import { APP_NAME } from "@/lib/brand";
import { AI_PICTURE, BG_PICKER, DIARY_PER_DAY } from "@/lib/business";
import { hasPreferredBg, preferredBg } from "@/lib/prefs";
import { useHomework } from "@/lib/homework";
import { useTopic } from "@/lib/useTopic";
import { pushDiary } from "@/lib/sync";
import { api, ApiError } from "@/lib/api";
import { drawPicture, enoughForPicture, picConsented, pictureStatus, setPicConsented } from "@/lib/pictureAi";
import { onDiariesChange, saveDiary, track, writtenToday, type Diary } from "@/lib/store";
import { rowSpans } from "@/lib/manuscript";
import { isBirthday } from "@/lib/social";
import { teacherReply } from "@/lib/teacher";
import { cleanTeacher, DEFAULT_TEACHER, myTeacher, setLocalTeacher, teacherById, teacherFace, type TeacherId } from "@/lib/teachers";
import { TeacherByline, TeacherSheet } from "./Teachers";
import { askTeacher, getConsent, setConsent } from "@/lib/teacherAi";
import type { WeatherId } from "@/lib/weather";
import CardSheet from "./CardSheet";
import ConsentSheet from "./ConsentSheet";
import PictureConsentSheet from "./PictureConsentSheet";
import { LoginSheet } from "./LoginBox";
import { openDemoSheet } from "./BetaBar";
import DeleteSheet from "./DeleteSheet";
import MineSheet from "./MineSheet";
import DiaryActions from "./DiaryActions";
import CrayonPad from "./CrayonPad";
import { BrandMark, BrandTitle, CakeIcon, StampSvg } from "./Icons";
import Manuscript, { READ_MS } from "./Manuscript";
import LateSheet, { daysBetween } from "./LateSheet";
import PraiseStickers from "./PraiseStickers";
import ReadAloud from "./ReadAloud";
import HomeworkSheet from "./HomeworkSheet";
import TopicBanner from "./TopicBanner";
import WeatherPicker from "./WeatherPicker";

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** 개발 서버(next dev)에선 하루 편수를 막지 않는다 (lib/business.ts DIARY_PER_DAY) */
const DEV = process.env.NODE_ENV !== "production";

/** 새 일기를 흰 종이(배경)로 시작하나 — 배경 고르기를 켜 두었고(BG_PICKER) 나 → 기본 설정에서 처음 배경을 고른 사람만. 아니면 AI 그려 줘 */
const startPlain = () => BG_PICKER && hasPreferredBg();

const DAY_DONE = `오늘 일기 ${DIARY_PER_DAY}편을 다 썼어요`;
const PICS_DONE = `오늘 그림 ${AI_PICTURE.perDay}번을 다 썼어요`;

export default function DiaryEditor() {
  const { me, refresh } = useMe();
  const [hwOpen, setHwOpen] = useState(false); // 오늘의 숙제(어른이 미션) 검사 시트
  const [date, setDate] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const [lateOpen, setLateOpen] = useState(false);
  // 우리 반에서 "숙제하러 가기"로 왔을 때: 반 숙제를 보여 주고, 다 쓰면 그 반에 낸다 (답장은 그 반 담임)
  const [classCtx, setClassCtx] = useState<{ id: string; name: string; homework: string | null; teacher: TeacherId } | null>(null);
  // 답장하는 선생님 (11-19 담임 선생님 시스템): 반 숙제면 우리 반 담임, 아니면 내 담임 (이름표 → 이 기기 → 담임 선생님)
  const [mine, setMine] = useState<TeacherId>(DEFAULT_TEACHER);
  const [teacherOpen, setTeacherOpen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이름표·이 기기에 정한 내 담임을 읽는다
    setMine(myTeacher(me?.teacher));
  }, [me?.teacher]);
  const replyBy: TeacherId = classCtx?.teacher ?? mine;
  const [weather, setWeather] = useState<WeatherId | null>(null);
  const topic = useTopic(date); // 그날 숙제 (선생님이 건 숙제 → 그날만의 숙제 → 요일 숙제)
  const hw = useHomework(date && date === today ? date : null, !!date && date === today); // 오늘 숙제 검사 (내가 냈나·몇 명이 했나)
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [bg, setBg] = useState<string | null>(defaultBg());
  const [secret, setSecret] = useState(false);
  const [done, setDone] = useState<Diary | null>(null);
  const [reading, setReading] = useState(false); // 선생님이 읽는 중
  const [cardOf, setCardOf] = useState<Diary | null>(null);
  const [del, setDel] = useState<Diary | null>(null); // 다 쓴 일기 지우기 (지울까요? 묻는 중)
  const [consentOpen, setConsentOpen] = useState(false);
  const [mineOpen, setMineOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // AI 그림 (11-11 클라이언트 피드백 "글을 쓰면 AI 가 그림을" → 11-12 사용자 "AI 그려 주고 거기에 붙이는 거니까", "AI 하나로 + 비상구"):
  // 그림칸에 안내 판 → 글을 쓰고 [그림 그려 줘] → AI 1차 그림이 깔리고 → 부족한 건 크레파스로 2차 완성 (이름표 있는 사람만 하루 3번, 다시 그리기까지. 개발 서버는 제한 없음).
  // AI 를 안 쓰거나 못 쓰면 '흰 종이에 그냥 그릴래요'
  const [aiOn, setAiOn] = useState(true); // false = 비상구로 고른 흰 종이
  const [aiPics, setAiPics] = useState<string[]>([]); // 오늘 그려 받은 그림들 (받은 순서, 마음에 드는 걸로 바꿔 깔 수 있다)
  const lastPic = aiPics.at(-1) ?? null;
  const [aiLeft, setAiLeft] = useState<number | null>(null); // 오늘 남은 횟수 (모르거나 제한 없으면 null)
  const [aiFree, setAiFree] = useState(false); // 개발 서버: 횟수 제한 없음
  const [aiReady, setAiReady] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [picAsk, setPicAsk] = useState(false); // 처음 한 번 국외 이전 동의
  const [aiLogin, setAiLogin] = useState(false);

  // 오늘 남은 횟수·오늘 그려 받은 그림 (이름표 있는 사람만)
  const loadPics = useCallback(async () => {
    if (!me || me.demo) return;
    const st = await pictureStatus().catch(() => null);
    if (!st) return;
    setAiReady(st.ready);
    setAiLeft(st.left);
    setAiFree(!!st.unlimited);
    setAiPics(st.urls);
  }, [me]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 서버에 물어본 뒤에 바뀐다
    void loadPics();
  }, [loadPics]);

  // 오늘 쓴 편수 (하루 DIARY_PER_DAY 편까지). 로그인·동기화로 일기장이 바뀌면 다시 센다
  const [wrote, setWrote] = useState(0);
  const countToday = useCallback(() => void writtenToday().then(setWrote), []);
  useEffect(() => {
    countToday();
    return onDiariesChange(countToday);
  }, [countToday]);
  const full = !DEV && wrote >= DIARY_PER_DAY;

  // 날짜는 브라우저에서만 정한다 (서버 시간과 어긋나지 않게)
  useEffect(() => {
    const t = todayKey();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 오늘 날짜는 기기 시계 기준
    setToday(t);
    // 달력에서 지난 날을 눌러 왔으면 그날 일기 (밀린 숙제), 아니면 오늘
    const want = new URLSearchParams(location.search).get("date");
    setDate(want && /^\d{4}-\d{2}-\d{2}$/.test(want) && want <= t ? want : t);
    // 처음엔 AI 그려 줘 (배경 고르기를 켜 두었고 처음 배경을 고른 사람만 그 배경)
    setAiOn(!startPlain());
    setBg(startPlain() ? preferredBg() : null);
    const cls = new URLSearchParams(location.search).get("class");
    if (cls && /^[a-f0-9]{24}$/.test(cls)) {
      api<{ class: { id: string; name: string; teacher?: string }; homework: string | null }>(`/api/classes/${cls}`)
        .then((r) => setClassCtx({ id: r.class.id, name: r.class.name, homework: r.homework, teacher: cleanTeacher(r.class.teacher) ?? DEFAULT_TEACHER }))
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const started = !!title.trim() || !!body.trim() || strokes.length > 0;
  // 켜 둔 채 날이 바뀌면 (휴대폰 앱은 뒤에 숨었다가 그대로 다시 열린다) 새 날로 다시 연다. 쓰는 중이면 그대로 둔다
  const writing = reading || (started && !done);
  useEffect(() => {
    if (!today || writing) return;
    const wake = () => document.visibilityState === "visible" && todayKey() !== today && location.reload();
    document.addEventListener("visibilitychange", wake);
    return () => document.removeEventListener("visibilitychange", wake);
  }, [today, writing]);

  const canSubmit = body.trim().length > 0 || strokes.length > 0;
  const textOk = enoughForPicture(title, body);

  // 내 담임 바꾸기: 이 기기에 남기고, 이름표가 있으면 서버에도 (둘러보기는 이 기기에만)
  const pickMine = (id: TeacherId) => {
    setMine(id);
    setLocalTeacher(id);
    setTeacherOpen(false);
    setToast(`이제 ${teacherById(id).name}이 답장해 줘요`);
    if (me && !me.demo) void api("/api/me", { method: "PATCH", json: { teacher: id } }).then(refresh, () => {});
  };

  // 흰 종이(비상구)·배경을 고르면 AI 그려 줘는 꺼진다
  const pickBg = (id: string | null) => {
    setBg(id);
    setAiOn(false);
  };
  // [AI 그려 줘]: 바로 그리지 않는다. 오늘 그려 받은 그림이 있으면 그걸 다시 깔고, 없으면 흰 종이 위에 안내 판
  const pickAi = () => {
    setAiOn(true);
    setBg(lastPic);
  };
  const leftNote = aiFree ? "개발 서버라 몇 번이든" : aiLeft === null ? `하루 ${AI_PICTURE.perDay}번` : `오늘 ${aiLeft}번 남았어요`;
  const drawAi = async (consented = picConsented()) => {
    if (!me) return setAiLogin(true);
    if (me.demo) return openDemoSheet();
    if (aiLeft === 0) return setToast(`${PICS_DONE}. 내일 또 그려 줄게요`);
    if (!textOk) return setToast("오늘 있었던 일을 조금 더 적어 주세요");
    if (!consented) return setPicAsk(true);
    setAiBusy(true);
    document.querySelector(".page .draw-box")?.scrollIntoView({ behavior: "smooth", block: "center" });
    try {
      const r = await drawPicture({ title, body, weather });
      setAiPics((a) => [...a, r.url]);
      setAiLeft(r.left);
      setBg(r.url);
      setAiOn(true);
      setToast("1차 그림이 왔어요! 부족한 건 크레파스로 더 그려요");
      track("ai_picture");
    } catch (e) {
      if (e instanceof ApiError && e.code === "used") setAiLeft(0);
      setToast(e instanceof ApiError ? e.message : "그림을 그리지 못했어요. 잠시 뒤에 다시 해 주세요");
    } finally {
      setAiBusy(false);
    }
  };

  // 비상구: AI 없이 흰 종이에 (AI 를 안 쓰거나 못 쓸 때)
  const skipAi = (
    <button type="button" className="ai-panel-skip" onClick={() => pickBg(null)}>
      흰 종이에 그냥 그릴래요
    </button>
  );
  // 그림칸 위 안내 판 (아직 그림을 안 받았을 때): 1차는 AI, 2차는 크레파스 (11-12 사용자 "AI 1차 그림을 그려 주면 부족한 건 추가해서 그려")
  const aiPanel = (
    <div className="ai-panel-in">
      <p className="ai-panel-h">AI 가 먼저 그려 줄게요</p>
      {!me || me.demo ? (
        <>
          <p className="ai-panel-p">오늘 있었던 일을 적으면 AI 가 1차 그림을 그려 줘요. 부족한 건 크레파스로 더 그려서 완성해요.</p>
          <button type="button" className="ai-panel-btn" onClick={() => (me?.demo ? openDemoSheet() : setAiLogin(true))}>
            {me?.demo ? "내 이름으로 시작하기" : "이름표 만들고 그려 받기"}
          </button>
          <p className="ai-panel-note">{me?.demo ? "예제 일기장 둘러보기에선 그려 받을 수 없어요" : `이름표가 있으면 하루 ${AI_PICTURE.perDay}번`}</p>
          {skipAi}
        </>
      ) : !aiReady ? (
        <>
          <p className="ai-panel-p">그림 AI 가 아직 준비 중이에요. 오늘은 흰 종이에 크레파스로 그려 볼까요?</p>
          <button type="button" className="ai-panel-btn" onClick={() => pickBg(null)}>
            흰 종이에 그리기
          </button>
        </>
      ) : aiLeft === 0 ? (
        <>
          <p className="ai-panel-p">{PICS_DONE}. 내일 또 그려 줄게요.</p>
          {lastPic && (
            <button type="button" className="ai-panel-btn" onClick={() => setBg(lastPic)}>
              오늘 그림 다시 깔기
            </button>
          )}
          {skipAi}
        </>
      ) : (
        <>
          <p className="ai-panel-step">
            <span className="al-no">1.</span>아래 원고지에 오늘 있었던 일을 적어요
          </p>
          <p className="ai-panel-step">
            <span className="al-no">2.</span>[그림 그려 줘] → AI 가 1차 그림을 그려 줘요
          </p>
          <p className="ai-panel-step">
            <span className="al-no">3.</span>부족한 건 크레파스로 더 그려서 완성!
          </p>
          <button type="button" className="ai-panel-btn" disabled={!textOk} onClick={() => void drawAi()}>
            {textOk ? "그림 그려 줘" : "글을 먼저 적어 주세요"}
          </button>
          <p className="ai-panel-note">{leftNote}</p>
          {skipAi}
        </>
      )}
    </div>
  );

  // 처음 낼 때 한 번: 선생님(Claude)이 직접 읽어도 되는지 묻는다
  const submit = () => {
    if (!canSubmit || !date) return;
    if (full) return setToast(`${DAY_DONE}. 내일 또 써요`);
    if (getConsent() === null) {
      setConsentOpen(true);
      return;
    }
    void handIn(getConsent() === "yes");
  };

  const handIn = async (useAi: boolean) => {
    if (!date) return;
    const lateDays = today ? daysBetween(date, today) : 0;
    // 일기 날짜가 내 생일이면 선생님이 축하한다 (11-10 사용자: "생일 날짜에는 선생님이 축하 메시지를")
    const bday = !!me?.birth && isBirthday(me.birth, date);
    const fallback = bday
      ? { line: "생일 축하해요! 생일에 쓴 일기라 도장을 두 번 찍고 싶어요.", stickers: ["bravo", "best"], stamp: "best" }
      : lateDays > 0
        ? { line: "밀린 숙제 발견! 개학 전날 밤 냄새가 나는데요? 그래도 냈으니 통과예요.", stickers: ["bravo", "laugh"], stamp: "cham" }
        : teacherReply(body + title, weather, "", replyBy);
    const draft: Diary = {
      id: newId(),
      date,
      weather,
      title: title.trim(),
      body: body.trim(),
      strokes,
      bg,
      teacher: fallback.line, // Claude 가 못 쓰면 이 답장
      stickers: fallback.stickers,
      stamp: fallback.stamp,
      late: lateDays > 0,
      teacherBy: "rule",
      teacherId: replyBy,
      secret,
      createdAt: Date.now(),
    };
    setDone(draft);
    setReading(true);
    // 1) 선생님이 한 줄씩 읽으며 밑줄을 긋는다 (그동안 Claude 가 한 줄을 쓴다)
    requestAnimationFrame(() =>
      document.querySelector(".manuscript")?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
    const lines = rowSpans(draft.body).filter((n) => n > 0).length;
    for (let i = 0; i < lines; i++) setTimeout(() => underlineSwish(), i * READ_MS + 40);
    const readFor = Math.max(1100, lines * READ_MS + 600);
    const [, ai] = await Promise.all([
      new Promise((r) => setTimeout(r, readFor)),
      useAi ? askTeacher(draft, lateDays, bday) : Promise.resolve(null),
    ]);
    const d: Diary = ai
      ? { ...draft, teacher: ai.line, teacherBy: "ai", care: ai.care, stickers: ai.stickers.length ? ai.stickers : draft.stickers, stamp: ai.stamp }
      : draft;
    try {
      await saveDiary(d);
    } catch {
      setToast("이 기기에 저장하지 못했어요. 카드로는 남길 수 있어요");
    }
    countToday();
    // 이름표가 있으면 서버에도 보관 (개근상도 여기서 받는다). 베타 둘러보기(예제 일기장)는 이 기기에만
    if (me && !me.demo) {
      pushDiary(d)
        .then(async (res) => {
          setDone((cur) => (cur && cur.id === d.id ? { ...cur, serverId: res.diary.serverId } : cur));
          // 한 달 개근상과 같이 '선생님과 상담하기'가 열린다 (나 화면)
          const month = res.awards.some((a) => a.kind === "streak30");
          if (month) setToast("한 달 개근상을 받았어요! 나 화면에서 선생님과 상담하기가 열렸어요");
          else if (res.awards.length) setToast(`${res.awards[0].label}을 받았어요! 나 › 상장함`);
          if (classCtx) {
            const ids = [...new Set([...(res.diary.classIds ?? []), classCtx.id])];
            await api(`/api/diaries/${res.diary.serverId}`, { method: "PATCH", json: { classIds: ids } });
            setDone((cur) => (cur && cur.id === d.id ? { ...cur, classIds: ids } : cur));
            setToast(`${classCtx.name} 반에 숙제를 냈어요`);
          }
        })
        .catch(() => {});
    }
    track("diary_created", { weather, chars: d.body.length, drew: strokes.length > 0, bg, by: d.teacherBy });
    // 2) 다 읽으면 도장 쾅 (도장이 종이에 닿는 0.3초쯤 짧게 진동)
    setDone(d);
    setReading(false);
    setTimeout(stampThump, 280);
    requestAnimationFrame(() =>
      document.getElementById("teacher")?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  const restart = useCallback(() => {
    setWeather(null);
    setTitle("");
    setBody("");
    setStrokes([]);
    setBg(startPlain() ? preferredBg() : null);
    setSecret(false);
    setAiOn(!startPlain());
    setDone(null);
    setReading(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const locked = !!done;
  const closed = full && !done && !started; // 오늘 쓸 만큼 다 썼다 → 일기장 대신 '내일 또 만나요' (쓰던 글이 있으면 그대로 보여 준다)

  // 머리와 오늘의 숙제: 일기를 다 쓴 날에도 숙제는 할 수 있어서 둘 다 쓴다
  const top = (
    <>
      <header className="topbar">
        <Link href="/?cover=1" className="brand" aria-label={`${APP_NAME} 처음으로`}>
          <BrandMark className="brand-mark" />
          <BrandTitle />
        </Link>
        <Link href={me ? "/me" : "/login?next=/"} className="toplink nametag-link">
          {me ? me.nickname : "이름표 만들기"}
        </Link>
      </header>

      {classCtx ? (
        <div className="topic-banner on">
          <span className="tb-label">{classCtx.name} 숙제</span>
          <span className="tb-topic">{classCtx.homework ?? "자유 주제"}</span>
          <span className="tb-btn done">{locked ? "반에 냄" : "다 쓰면 반에 내요"}</span>
        </div>
      ) : (
        date &&
        today &&
        date === today && (
          <TopicBanner
            date={date}
            topic={hw.data?.mission ?? topic}
            weather={weather}
            done={!!hw.data?.mine}
            count={hw.data?.count}
            onOpen={() => setHwOpen(true)}
            onPickDay={locked || closed ? undefined : () => setLateOpen(true)}
          />
        )
      )}
      <HomeworkSheet open={hwOpen} onClose={() => setHwOpen(false)} day={hw.data} onDone={hw.reload} />
    </>
  );

  if (closed)
    return (
      <main className="app">
        {top}
        <section className="al-note day-done" aria-label={DAY_DONE}>
          <span className="al-tab">알림장</span>
          <p className="al-line al-head">{DAY_DONE}</p>
          <p className="al-line">내일 또 만나요. 기다릴게요!</p>
          <p className="al-small">하루에 {DIARY_PER_DAY}편까지 쓸 수 있어요. 밀린 일기도 쓴 날로 세요.</p>
        </section>
        <Link href="/diary" className="btn">
          내 일기장 보기
        </Link>
      </main>
    );

  return (
    <main className="app">
      {top}

      <article className={`page${done && !reading ? " stamped" : ""}`} aria-label="오늘의 그림일기">
        <div className="page-head">
          <button type="button" className="page-date date-btn" onClick={() => !locked && setLateOpen(true)} disabled={locked}>
            {date ? koreanDate(date) : ""}
            {date && today && date < today && <span className="late-tag">밀린 숙제</span>}
            {date && me?.birth && isBirthday(me.birth, date) && (
              <span className="bday-tag">
                <CakeIcon />
                생일
              </span>
            )}
          </button>
          <WeatherPicker value={weather} onChange={setWeather} readOnly={locked} />
        </div>

        <CrayonPad
          strokes={strokes}
          onChange={setStrokes}
          bg={bg}
          onBg={pickBg}
          readOnly={locked}
          onPickMine={() => setMineOpen(true)}
          ai={{ on: aiOn, pic: lastPic, busy: aiBusy, onPick: pickAi, panel: aiPanel }}
        />

        <div className="title-row">
          <label htmlFor="title">제목</label>
          <input
            id="title"
            value={title}
            maxLength={16}
            placeholder={classCtx?.homework ?? "드디어 금요일"}
            onChange={(e) => setTitle(e.target.value)}
            readOnly={locked}
            autoComplete="off"
          />
        </div>

        <div className="manu-wrap">
          <Manuscript value={body} onChange={setBody} readOnly={locked} checked={!!done} />
          {done && !reading && !!done.stickers?.length && <PraiseStickers ids={done.stickers} animate delay={1500} />}
        </div>

        {/* 원고지 아래 [그림 그려 줘]. 그림을 받은 뒤에는 '다시 그려 줘' (다시 그리는 것도 하루 횟수에 들어간다, 12-30 사용자 "수정까지 해서 3회") */}
        {aiOn && !locked && aiLeft !== 0 && (
          <div className="ai-under">
            <button type="button" className="ai-under-btn" disabled={aiBusy || (!!me && !me.demo && !textOk)} onClick={() => void drawAi()}>
              {aiBusy ? "그리는 중이에요…" : isAiPic(bg) ? "이 글로 다시 그려 줘" : "이 글로 그림 그려 줘"}
            </button>
            <span className="ai-under-note">
              {textOk ? (isAiPic(bg) ? "새 1차 그림으로 바뀌어요" : "그림칸에 1차 그림이 깔려요") : "글을 조금 더 적으면 그려 줘요"} · {leftNote}
            </span>
          </div>
        )}
        {aiOn && !locked && aiLeft === 0 && isAiPic(bg) && (
          <div className="ai-under">
            <span className="ai-under-note">{PICS_DONE}. 부족한 건 크레파스로 그려요</span>
          </div>
        )}
        {/* 오늘 받은 그림이 여러 장이면 마음에 드는 걸로 (다시 그려 받아도 앞 그림이 남아 있다) */}
        {aiOn && !locked && aiPics.length > 1 && (
          <div className="ai-picks" role="group" aria-label="오늘 받은 그림 중에 고르기">
            {aiPics.map((u, i) => (
              <button key={u} type="button" className="ai-pick" aria-pressed={bg === u} disabled={aiBusy} onClick={() => setBg(u)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bgImage(u) ?? u} alt={`오늘 받은 ${i + 1}번째 그림`} />
              </button>
            ))}
          </div>
        )}

        {done && reading && (
          <div className="teacher" id="teacher">
            <div className="teacher-reading" role="status">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="t-face sm" src={teacherFace(done.teacherId, true)} alt="" width={30} height={30} />
              {teacherById(done.teacherId).name}
              {done.body ? "이 읽고 있어요" : "이 그림을 보고 있어요"}
              <span className="dots" />
            </div>
          </div>
        )}
        {done && !reading && (
          <div className="teacher" id="teacher">
            <TeacherByline id={done.teacherId} line={done.teacher} />
            <div className="teacher-line writing">{done.teacher}</div>
            <StampSvg className="stamp landing" stamp={done.stamp} />
          </div>
        )}
        {done && !reading && done.care && (
          <p className="care-note">
            마음이 많이 힘들면 혼자 견디지 말고 <a href="tel:109">109</a>(자살예방 상담전화, 24시간)에 전화해 주세요.
          </p>
        )}
      </article>

      {!done ? (
        <>
          <div style={{ marginTop: 12, padding: "0 4px" }}>
            <label className="check">
              <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
              <span className="box">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 8.5 6.5 12 13 4" />
                </svg>
              </span>
              <span style={{ fontSize: 14 }}>비밀 일기 (보낼 때 글씨는 크레파스로 가려요)</span>
            </label>
          </div>
          {/* 답장해 줄 선생님 (11-19 담임 선생님 시스템): 반 숙제면 우리 반 담임(반장이 정함), 아니면 내 담임(여기서 바꿈) */}
          <div className="t-pick-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="t-face" src={teacherFace(replyBy, true)} alt="" width={36} height={36} />
            <span>
              <small>{classCtx ? `${classCtx.name} 담임` : "내 담임"}</small>
              {teacherById(replyBy).name}
            </span>
            {!classCtx && (
              <button type="button" className="linkish" onClick={() => setTeacherOpen(true)}>
                바꾸기
              </button>
            )}
          </div>
          <button type="button" className="btn" disabled={!canSubmit || aiBusy || full} onClick={submit}>
            {full ? DAY_DONE : `${teacherById(replyBy).name}께 내기`}
          </button>
          <p className="note day-count">
            하루에 {DIARY_PER_DAY}편까지 쓸 수 있어요 · 오늘 {wrote}편 썼어요{DEV && " (개발 서버라 더 써도 돼요)"}
          </p>
        </>
      ) : reading ? null : (
        <>
          <ReadAloud diary={done} />
          <button type="button" className="btn" onClick={() => setCardOf(done)}>
            카드로 만들어 자랑하기
          </button>
          <DiaryActions diary={done} onChange={setDone} onToast={setToast} />
          <div className="btn-row">
            <Link href="/diary" className="btn plain">
              내 일기장 보기
            </Link>
            {!full && (
              <button type="button" className="btn plain" onClick={restart}>
                새로 쓰기
              </button>
            )}
          </div>
          {full && <p className="note day-count">{DAY_DONE}. 내일 또 만나요!</p>}
          <p className="erase-row">
            <button type="button" className="linkish" onClick={() => setDel(done)}>
              이 일기 지우기
            </button>
          </p>
        </>
      )}

      <p className="note">
        {me?.demo
          ? "예제 일기장을 둘러보는 중이라 일기는 이 기기에만 저장돼요. 내 이름으로 시작하면 내 일기장으로 옮겨 가요."
          : me
            ? "이름표가 있어서 일기가 이 기기와 서버에 함께 보관돼요. 게시판과 우리 반에는 직접 보낼 때만 올라가요."
            : "일기는 이 기기에만 저장돼요. 이름표를 만들면 게시판에 붙이고 우리 반과 나눌 수 있어요."}
      </p>


      <LateSheet
        open={lateOpen}
        today={today}
        value={date}
        onClose={() => setLateOpen(false)}
        onPick={(k) => {
          setDate(k);
          setLateOpen(false);
        }}
      />
      <MineSheet
        open={mineOpen}
        onClose={() => setMineOpen(false)}
        onPick={(d) => {
          if (strokes.length && !confirm("지금 그린 그림 대신 이 그림을 가져올까요?")) return;
          setBg(d.bg ?? null);
          setStrokes(d.strokes.map((st) => ({ ...st, points: [...st.points] })));
          setMineOpen(false);
          track("mine_reuse");
        }}
      />
      <PictureConsentSheet
        open={picAsk}
        onClose={() => setPicAsk(false)}
        onAnswer={(yes) => {
          setPicAsk(false);
          if (!yes) return;
          setPicConsented();
          void drawAi(true);
        }}
      />
      <LoginSheet open={aiLogin} onClose={() => setAiLogin(false)} next="/" why={`AI 그림은 이름표가 있으면 하루 ${AI_PICTURE.perDay}번 그려 줘요.`} />
      <TeacherSheet
        open={teacherOpen}
        onClose={() => setTeacherOpen(false)}
        value={mine}
        onPick={pickMine}
        title="내 담임 선생님 고르기"
        desc="혼자 쓴 일기는 내 담임 선생님이 읽고 그 선생님 말투로 답장해 줘요. 반 숙제는 반장이 정한 우리 반 담임이 답장해요."
      />
      <ConsentSheet
        open={consentOpen}
        onAnswer={(yes) => {
          setConsent(yes ? "yes" : "no");
          setConsentOpen(false);
          track("ai_consent", { yes });
          void handIn(yes);
        }}
        onClose={() => setConsentOpen(false)}
      />
      <CardSheet diary={cardOf} onClose={() => setCardOf(null)} onToast={setToast} />
      <DeleteSheet
        diary={del}
        onClose={() => setDel(null)}
        onToast={setToast}
        onDeleted={() => {
          setDel(null);
          restart(); // 지웠으면 빈 일기장으로 (다시 쓰고 싶을 때)
          countToday();
          void loadPics(); // 그 일기로 받은 그림도 지워졌다
        }}
      />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}
