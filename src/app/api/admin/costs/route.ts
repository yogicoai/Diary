// 교무실 AI 비용 (12-30 사용자: "크레파스 그림 1장 최소 비용, 선생님별로 답장 달아 줬을 때의 비용"): 최근 30일 장부(costs)를 항목별로 더한다.
// 기록이 아직 없는 항목은 시험에서 잰 값(aiCost.ts BASE)으로 보여 준다.

import type { NextRequest } from "next/server";
import { AI_PICTURE, DIARY_PER_DAY, PICTURE_PACK, TEACHER_TALK } from "@/lib/business";
import { adminJson, kstDays, requireStaff } from "@/lib/server/admin";
import { BASE, KRW, type CostItem } from "@/lib/server/aiCost";
import { cols } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { TEACHERS } from "@/lib/teachers";

const DAYS = 30;

export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireStaff(req);
    const { costs } = await cols();
    const rows = await costs
      .aggregate<{ _id: string; calls: number; usd: number }>([
        { $match: { day: { $gte: kstDays(DAYS)[0] } } },
        { $group: { _id: "$item", calls: { $sum: "$calls" }, usd: { $sum: "$usd" } } },
      ])
      .toArray();
    const by = new Map(rows.map((r) => [r._id, r]));
    const won = (usd: number) => usd * KRW.rate;
    /** 한 번에 드는 돈(원)과 30일 기록 */
    const unit = (item: CostItem) => {
      const r = by.get(item);
      return { won: won(r ? r.usd / r.calls : BASE[item]), calls: r?.calls ?? 0, sum: won(r?.usd ?? 0) };
    };

    const scene = unit("picture:scene");
    const draw = unit("picture:draw");
    return adminJson({
      days: DAYS,
      krw: KRW,
      picture: { won: scene.won + draw.won, calls: draw.calls, sum: scene.sum + draw.sum },
      replies: TEACHERS.map((t) => ({ id: t.id, name: t.name, ...unit(`reply:${t.id}`) })),
      talk: unit("talk"),
      total: won(rows.reduce((a, r) => a + r.usd, 0)),
      limits: { pictures: AI_PICTURE.perDay, picturesAll: AI_PICTURE.dailyCap, diaries: DIARY_PER_DAY, talks: TEACHER_TALK.perDay },
      pack: PICTURE_PACK,
    });
  });
}
