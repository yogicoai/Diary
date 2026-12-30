// AI 비용 장부 (12-30 사용자: "어드민에서 크레파스 그림 1장 최소 비용, 선생님별로 답장 달아 줬을 때의 비용").
//   AI 를 부를 때마다 응답에 적혀 오는 토큰 수 × 공식 단가 = 나간 돈을 날짜·항목별로 더해 둔다 (costs 컬렉션, 화면 = 교무실 AI 비용).
//   사람·일기 글은 남기지 않는다. 서버·그림 보관함(카페24)·목소리(Typecast)·게시판 검사 AI 는 들어 있지 않다.

import { after } from "next/server";
import type { TeacherId } from "@/lib/teachers";
import { kstKey } from "./awards";
import { cols, NoDbError } from "./db";

/** 그림 한 장 = 그릴 장면 정리(Claude) + 그림(OpenAI) · 답장은 선생님마다 · talk = 상담 한마디 */
export type CostItem = "picture:scene" | "picture:draw" | "talk" | `reply:${TeacherId}`;

// 100만 토큰에 몇 달러 (2026-12-30 공식 가격표). 모델을 바꾸면 여기도 같이 바꾼다
//   claude-haiku-5-5 (프롬프트 10만 토큰까지): https://platform.claude.com/docs/en/about-claude/pricing
//   gpt-image-2.5-flare: https://developers.openai.com/api/docs/pricing
const HAIKU = { input: 0.1, output: 0.5 };
const IMAGE = { text: 5, image: 8, output: 30 };

/** 원으로 바꿔 보여 줄 때 쓰는 환율 */
export const KRW = { rate: 1331, date: "2026-12-30" };

export function haikuUsd(u: { input_tokens: number; output_tokens: number }): number {
  return (u.input_tokens * HAIKU.input + u.output_tokens * HAIKU.output) / 1e6;
}

/** OpenAI 그림 응답의 usage */
export type ImageUsage = { output_tokens?: number; input_tokens_details?: { text_tokens?: number; image_tokens?: number } };

export function imageUsd(u: ImageUsage): number {
  const d = u.input_tokens_details;
  return ((d?.text_tokens ?? 0) * IMAGE.text + (d?.image_tokens ?? 0) * IMAGE.image + (u.output_tokens ?? 0) * IMAGE.output) / 1e6;
}

const said = (input_tokens: number, output_tokens: number) => haikuUsd({ input_tokens, output_tokens });
/** 기록이 아직 없는 항목에 보여 줄 값 = 시험에서 잰 토큰 수 × 단가 (2026-12-30: 같은 일기를 여섯 선생님에게 한 번씩).
 *  그림은 아직 새 모델로 그려 보지 않아서 공식 표의 그림 토큰(1536×1024 낮은 품질 158개) + 글 220개 = 최소. 화풍 참고 그림을 읽는 값은 빠져 있다 */
export const BASE: Record<CostItem, number> = {
  "picture:scene": said(1100, 90),
  "picture:draw": imageUsd({ input_tokens_details: { text_tokens: 220 }, output_tokens: 158 }),
  talk: said(5000, 90),
  "reply:homeroom": said(3893, 93),
  "reply:dean": said(4043, 93),
  "reply:principal": said(3979, 98),
  "reply:pe": said(3891, 66),
  "reply:art": said(4038, 88),
  "reply:nurse": said(3986, 106),
};

/** 나간 돈 적기: 응답을 보낸 뒤에 적고, 못 적어도(DB 없음 등) 그림·답장은 그대로 나간다 */
export function addCost(item: CostItem, usd: number) {
  after(async () => {
    try {
      const { costs } = await cols();
      await costs.updateOne({ day: kstKey(), item }, { $inc: { calls: 1, usd } }, { upsert: true });
    } catch (e) {
      if (!(e instanceof NoDbError)) console.error("AI 비용을 못 적었어요:", e instanceof Error ? e.message : e);
    }
  });
}
