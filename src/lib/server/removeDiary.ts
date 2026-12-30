// 내 일기 지우기 (11-09 사용자: "이야기 지우기"). 일기·반응·신고·짝꿍 한마디를 지우고,
// 게시판 카드 그림·AI 그림(다시 그리기 전 것까지, 다른 일기가 쓰지 않으면)은 응답을 보낸 뒤 저장소에서 지운다.
// 지운 기기 id 는 남겨 둔다 → 늦게 도착한 올리기(동기화)를 POST /api/diaries 가 410 으로 거절해서 되살아나지 않는다.

import type { ObjectId } from "mongodb";
import { after } from "next/server";
import { cols, type DiaryDoc } from "./db";
import { isStoredImage, removeImages } from "./storage";

/** AI 그림: 이 일기에 깐 그림 + 같은 날 그려 받은 다른 그림(다시 그리기 전 것) 중 남은 일기가 쓰지 않는 것 → 지울 파일 주소.
 *  장부(pictures)의 칸은 남기고 주소만 비운다 → 지워도 그날 횟수는 돌아오지 않고, 지운 그림을 다시 깔라고 보여 주지도 않는다 */
async function dropPictures(userId: ObjectId, bg: string | null): Promise<string[]> {
  if (!bg || !isStoredImage(bg, "ai")) return [];
  const { diaries, pictures } = await cols();
  const pic = await pictures.findOne({ userId, url: bg }, { projection: { day: 1 } });
  const sameDay = pic ? await pictures.distinct("url", { userId, day: pic.day }) : [];
  const urls = [...new Set([bg, ...sameDay.filter((u): u is string => !!u)])];
  const used = new Set(await diaries.distinct("bg", { userId, bg: { $in: urls } }));
  const gone = urls.filter((u) => !used.has(u));
  await pictures.updateMany({ userId, url: { $in: gone } }, { $set: { url: null } });
  return gone;
}

/** 지웠으면 true, 서버에 없던 일기면 false (지운 표시는 어느 쪽이든 남긴다) */
export async function removeMyDiary(userId: ObjectId, clientId: string, d: DiaryDoc | null): Promise<boolean> {
  const { diaries, reactions, reports, notes, goneDiaries, awards } = await cols();
  await goneDiaries.updateOne({ userId, clientId }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  if (!d) return false;
  // 이 일기로 받은 주간 상장은 남기되, 상장 글에 적힌 일기 제목은 뺀다 (지운 일기의 글이 남지 않게)
  const won = await awards.find({ diaryId: d._id }, { projection: { detail: 1 } }).toArray();
  await Promise.all([
    diaries.deleteOne({ _id: d._id }),
    reactions.deleteMany({ diaryId: d._id }),
    reports.deleteMany({ diaryId: d._id }),
    notes.deleteMany({ diaryId: d._id }),
    ...won.map((a) => awards.updateOne({ _id: a._id }, { $set: { detail: a.detail.replace(/^「.*?」로 /, "") } })),
  ]);
  const files: string[] = d.board ? [d.board.cardUrl, d.board.thumbUrl] : [];
  files.push(...(await dropPictures(userId, d.bg)));
  if (files.length) after(() => removeImages(files));
  return true;
}
