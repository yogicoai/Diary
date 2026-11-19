// 우리 반 담임 고르기 (반장만, 11-19 담임 선생님 시스템): 반 숙제로 쓴 일기에 이 선생님이 답장한다

import type { NextRequest } from "next/server";
import { cols } from "@/lib/server/db";
import { memberClass } from "@/lib/server/find";
import { assertRate, assertSameOrigin, handle, HttpError, json, readJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/session";
import { cleanTeacher } from "@/lib/teachers";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  return handle(async () => {
    assertSameOrigin(req);
    const user = await requireUser(req);
    assertRate(`classTeacher:${user._id}`, 30, 60 * 60 * 1000);
    const c = await memberClass((await params).id, user);
    if (!c.ownerId.equals(user._id)) throw new HttpError(403, "owner", "담임 선생님은 반장만 정할 수 있어요");
    const teacher = cleanTeacher((await readJson<{ teacher?: string }>(req)).teacher);
    if (!teacher) throw new HttpError(400, "teacher", "선생님을 다시 골라 주세요");
    const { classes } = await cols();
    await classes.updateOne({ _id: c._id }, { $set: { teacher } });
    return json({ teacher });
  });
}
