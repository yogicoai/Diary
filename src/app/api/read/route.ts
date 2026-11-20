// 목소리 (Typecast)
// 1) 아이 목소리로 일기 읽어 주기. 11-09 사용자: 여자아이 = 수아, 남자아이 = 태지. 무료판은 끔 (lib/business.ts READ_ALOUD)
// 2) 선생님 목소리로 답장 한 줄 읽어 주기 (11-19 담임 선생님 시스템). 선생님마다 목소리 = lib/server/teacherPersona.ts.
//    사용자 결정 "개발 서버에서 먼저": 개발 서버(next dev)이거나 TEACHER_VOICE.live 일 때만 (lib/business.ts)
// - 키: TYPECAST_API_KEY (서버 환경변수에만). 없으면 꺼짐 → 화면에 버튼이 안 보인다.
//   지금 계정은 보이스동화·한글나라와 같이 쓴다 → 운영에 켜려면 이 앱 전용 요금제·키가 필요 (CLAUDE.md)
// - 1글자 = 1크레딧. 이번 달 사용이 안전선을 넘으면 잠근다. 같은 글은 기기에 저장해 다시 부르지 않는다(lib/readAloud.ts).
// - Typecast(네오사피엔스)는 국내 회사라 국외 이전이 아니다. 개인정보 처리방침의 처리 위탁에 적는다.

import { z } from "zod";
import { READ_ALOUD, TEACHER_VOICE } from "@/lib/business";
import { readScript, READ_TEMPO } from "@/lib/readScript";
import { PERSONAS, type VoiceAct } from "@/lib/server/teacherPersona";
import { TEACHER_IDS } from "@/lib/teachers";

const API = "https://api.typecast.ai";
const MODEL = "ssfm-v30";
const VOICES = {
  girl: "tc_6699eb5749dfac016c29445c", // 수아
  boy: "tc_660645fb8db3e2c06ff7070b", // 태지
} as const;
const SAFE_LIMIT = 190_000; // 같은 계정 전체(이번 달) 안전선

const KidBody = z.object({
  voice: z.enum(["girl", "boy"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weather: z.string().nullable(),
  title: z.string().max(30),
  body: z.string().max(240),
});
// 선생님 답장 한 줄 (답장은 60자에서 잘린다 — api/teacher fitLine)
const TeacherBody = z.object({
  teacher: z.enum(TEACHER_IDS),
  line: z.string().min(1).max(70),
});

// 이번 달 사용량: 5분마다 한 번만 묻고, 그 사이엔 여기서 더해 간다
let sub: { at: number; used: number } | null = null;
let since = 0;
async function usedThisMonth(key: string): Promise<number | null> {
  if (sub && Date.now() - sub.at < 5 * 60 * 1000) return sub.used + since;
  try {
    const res = await fetch(`${API}/v1/users/me/subscription`, { headers: { "X-API-KEY": key } });
    if (!res.ok) return null;
    const d = (await res.json()) as { credits?: { used_credits?: number } };
    sub = { at: Date.now(), used: Number(d.credits?.used_credits ?? 0) };
    since = 0;
    return sub.used;
  } catch {
    return null;
  }
}

// 남용 막기 (서버 인스턴스마다 따로 셈, 한 시간에 max 번)
const hits = new Map<string, number[]>();
function limited(key: string, max: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

const kidOn = () => READ_ALOUD && !!process.env.TYPECAST_API_KEY;
const teacherOn = () => !!process.env.TYPECAST_API_KEY && (TEACHER_VOICE.live || process.env.NODE_ENV !== "production");

/** 버튼을 보여 줄지: on = 아이 목소리로 일기 읽기, teacher = 선생님 목소리로 답장 읽기 */
export function GET() {
  return Response.json({ on: kidOn(), teacher: teacherOn() });
}

// 선생님 연기톤 → Typecast prompt (ssfm-v30). 아이 목소리는 연기 없이 기본 목소리
function actPrompt(act: VoiceAct) {
  return "cue" in act
    ? { emotion_type: "smart", previous_text: act.cue }
    : { emotion_type: "preset", emotion_preset: act.preset, emotion_intensity: act.intensity };
}

async function speak(key: string, voiceId: string, text: string, tempo: number, act?: VoiceAct): Promise<Response> {
  const used = await usedThisMonth(key);
  if (used !== null && used + text.length > SAFE_LIMIT) {
    return Response.json({ error: "month_limit" }, { status: 429 });
  }
  const res = await fetch(`${API}/v1/text-to-speech`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-KEY": key },
    body: JSON.stringify({
      voice_id: voiceId,
      text,
      model: MODEL,
      language: "kor",
      ...(act ? { prompt: actPrompt(act) } : {}),
      output: { audio_format: "mp3", audio_tempo: tempo }, // 빠르기는 output 안에만 먹는다 (보이스동화 실측)
    }),
  });
  if (!res.ok) {
    return Response.json({ error: res.status === 402 ? "credits" : "voice" }, { status: 502 });
  }
  since += text.length;
  return new Response(await res.arrayBuffer(), {
    headers: { "Content-Type": res.headers.get("content-type") ?? "audio/mpeg", "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  const key = process.env.TYPECAST_API_KEY;
  if (!key) return Response.json({ error: "off" }, { status: 503 });

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return Response.json({ error: "origin" }, { status: 403 });
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  // 선생님 목소리: 답장 한 줄만
  if (raw && typeof raw === "object" && "teacher" in raw) {
    if (!teacherOn()) return Response.json({ error: "off" }, { status: 503 });
    if (limited(`t:${ip}`, 30)) return Response.json({ error: "too_many" }, { status: 429 });
    const input = TeacherBody.safeParse(raw);
    if (!input.success) return Response.json({ error: "bad_request" }, { status: 400 });
    const line = input.data.line.replace(/["'“”‘’]/g, "").replace(/\s+/g, " ").trim();
    if (!line) return Response.json({ error: "empty" }, { status: 400 });
    const v = PERSONAS[input.data.teacher].voice;
    return speak(key, v.id, line, v.tempo, v.act);
  }

  // 아이 목소리: 일기 읽기
  if (!kidOn()) return Response.json({ error: "off" }, { status: 503 });
  if (limited(ip, 12)) return Response.json({ error: "too_many" }, { status: 429 });
  const input = KidBody.safeParse(raw);
  if (!input.success) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!input.data.title.trim() && !input.data.body.trim()) return Response.json({ error: "empty" }, { status: 400 });
  return speak(key, VOICES[input.data.voice], readScript(input.data), READ_TEMPO[input.data.voice]);
}
