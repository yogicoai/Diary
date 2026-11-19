"use client";

// "나" → 기본 설정: 내 담임 선생님 / 일기장(테마) / 표지 그림 / 새 일기의 처음 배경(BG_PICKER 일 때만) / 넓은 화면 배경 / 소리·진동 / 선생님이 직접 읽기(AI 동의)

import { useEffect, useState } from "react";
import { BACKGROUNDS, bgThumb } from "@/lib/backgrounds";
import { BG_PICKER } from "@/lib/business";
import { setCoverPic, useCoverPic } from "@/lib/coverPic";
import { preferredBg, setPreferredBg, setWebBg, WEB_BG_MODES, webBg, type WebBgId } from "@/lib/prefs";
import { WEB_BACKDROP_GROUPS, WEB_BACKDROPS, webBackdropThumb } from "@/lib/webBackdrops";
import { hapticOn, setHaptic, setSound, soundOn } from "@/lib/feel";
import { getConsent, setConsent, type Consent } from "@/lib/teacherAi";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { myTeacher, setLocalTeacher, teacherById, teacherFace, type TeacherId } from "@/lib/teachers";
import CoverPicSheet from "./CoverPicSheet";
import { PencilIcon } from "./Icons";
import { TeacherSheet } from "./Teachers";
import ThemePicker from "./ThemePicker";

export default function SettingsBox() {
  const [bg, setBg] = useState<string | null | undefined>(undefined);
  const [consent, setC] = useState<Consent>(null);
  const [web, setWeb] = useState<WebBgId>("theme");
  const [sound, setSnd] = useState(true);
  const [haptic, setHap] = useState(true);
  const cover = useCoverPic(320, 240); // 그림일기장 표지 그림 (내 그림 / 학교 운동장)
  const [coverOpen, setCoverOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이 기기 설정을 한 번 읽는다
    setBg(preferredBg());
    setC(getConsent());
    setWeb(webBg());
    setSnd(soundOn());
    setHap(hapticOn());
  }, []);

  const pickBg = (id: string | null) => {
    setPreferredBg(id);
    setBg(id);
  };

  const pickWeb = (id: WebBgId) => {
    setWebBg(id);
    setWeb(id);
  };

  // 내 담임 선생님 (11-19 담임 선생님 시스템): 혼자 쓴 일기에 답장한다. 이 기기 + 이름표(로그인했으면)
  const { me, refresh } = useMe();
  const [mine, setMine] = useState<TeacherId>("homeroom");
  const [teacherOpen, setTeacherOpen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이름표·이 기기에 정한 내 담임을 읽는다
    setMine(myTeacher(me?.teacher));
  }, [me?.teacher]);
  const pickTeacher = (id: TeacherId) => {
    setMine(id);
    setLocalTeacher(id);
    setTeacherOpen(false);
    if (me && !me.demo) void api("/api/me", { method: "PATCH", json: { teacher: id } }).then(refresh, () => {});
  };
  const t = teacherById(mine);

  return (
    <section className="settings" aria-label="기본 설정">
      <h2 className="section-title">기본 설정</h2>

      <h3 className="set-title">내 담임 선생님</h3>
      <button type="button" className="t-set" onClick={() => setTeacherOpen(true)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="t-face" src={teacherFace(t.id, true)} alt="" width={52} height={52} />
        <span className="t-set-main">
          <b>{t.name}</b>
          <small>{t.tag}</small>
        </span>
        <span className="t-set-go">바꾸기</span>
      </button>
      <TeacherSheet
        open={teacherOpen}
        onClose={() => setTeacherOpen(false)}
        value={mine}
        onPick={pickTeacher}
        title="내 담임 선생님 고르기"
        desc="혼자 쓴 일기는 내 담임 선생님이 읽고 그 선생님 말투로 답장해 줘요. 반 숙제는 반장이 정한 우리 반 담임이 답장해요."
      />

      <h3 className="set-title">일기장</h3>
      <ThemePicker />

      <h3 className="set-title">그림일기장 표지 그림</h3>
      <div className="bg-tray wrap" role="radiogroup" aria-label="표지 그림">
        <button type="button" role="radio" aria-checked={!cover.id} className="bg-tile" onClick={() => setCoverPic(null)}>
          <span className="bg-thumb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bgThumb("schoolyard")} alt="" loading="lazy" />
          </span>
          <span className="bg-name">학교 운동장</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!!cover.id}
          className={`bg-tile${cover.src ? "" : " blank"}`}
          onClick={() => setCoverOpen(true)}
        >
          <span className="bg-thumb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cover.src ? <img src={cover.src} alt="" /> : <PencilIcon />}
          </span>
          <span className="bg-name">{cover.src ? "내 그림 바꾸기" : "내 그림 고르기"}</span>
        </button>
      </div>
      <CoverPicSheet open={coverOpen} onClose={() => setCoverOpen(false)} current={cover.id} />

      {/* 11-12 부터 그림은 AI 하나로 → 배경 고르기를 켰을 때만 (business.ts BG_PICKER) */}
      {BG_PICKER && (
        <>
          <h3 className="set-title">새 일기의 처음 배경</h3>
          <div className="bg-tray wrap" role="radiogroup" aria-label="처음 배경">
            <button type="button" role="radio" aria-checked={bg === null} className="bg-tile blank" onClick={() => pickBg(null)}>
              <span className="bg-thumb">
                <PencilIcon />
              </span>
              <span className="bg-name">직접 그리기</span>
            </button>
            {BACKGROUNDS.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={bg === b.id} className="bg-tile" onClick={() => pickBg(b.id)}>
                <span className="bg-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={bgThumb(b.id)} alt="" loading="lazy" />
                </span>
                <span className="bg-name">{b.name}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* 넓은 화면에서만 보이는 설정이라(이 기기 저장) 휴대폰 화면에선 감춘다 */}
      <div className="web-bg-set">
        <h3 className="set-title">넓은 화면(PC) 일기장 뒤 배경</h3>
        <div role="radiogroup" aria-label="넓은 화면 배경">
          <div className="web-bgs">
            {WEB_BG_MODES.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={web === b.id}
                className={`web-bg ${b.id}`}
                onClick={() => pickWeb(b.id)}
              >
                <span className="wb-thumb" />
                <span className="bg-name">{b.name}</span>
              </button>
            ))}
          </div>
          {WEB_BACKDROP_GROUPS.map((g) => (
            <div key={g} role="group" aria-label={g}>
              <p className="web-bg-group">{g}</p>
              <div className="web-bgs">
                {WEB_BACKDROPS.filter((b) => b.group === g).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={web === b.id}
                    className="web-bg"
                    onClick={() => pickWeb(b.id)}
                  >
                    <span className="wb-thumb" style={{ backgroundImage: `url("${webBackdropThumb(b.id)}")` }} />
                    <span className="bg-name">{b.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <h3 className="set-title">소리·진동</h3>
      <div className="set-toggles">
        <label className="check set-check">
          <input type="checkbox" checked={sound} onChange={(e) => (setSound(e.target.checked), setSnd(e.target.checked))} />
          <span className="box">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8.5 6.5 12 13 4" />
            </svg>
          </span>
          <span>
            소리
            <small>크레파스 사각사각, 연필 톡, 도장 쿵</small>
          </span>
        </label>
        <label className="check set-check">
          <input type="checkbox" checked={haptic} onChange={(e) => (setHaptic(e.target.checked), setHap(e.target.checked))} />
          <span className="box">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8.5 6.5 12 13 4" />
            </svg>
          </span>
          <span>
            진동
            <small>그을 때 손끝 느낌 (안드로이드)</small>
          </span>
        </label>
      </div>

      <h3 className="set-title">선생님이 직접 읽기</h3>
      <label className="check set-check">
        <input
          type="checkbox"
          checked={consent === "yes"}
          onChange={(e) => {
            const v = e.target.checked ? "yes" : "no";
            setConsent(v);
            setC(v);
          }}
        />
        <span className="box">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5 6.5 12 13 4" />
          </svg>
        </span>
        <span>
          AI(Anthropic의 Claude)가 일기를 읽고 선생님 한 줄을 써요
          <small>끄면 미리 준비된 한 줄로 도장을 찍어요. 켜면 일기 글이 미국 서버로 보내져요.</small>
        </span>
      </label>
    </section>
  );
}
