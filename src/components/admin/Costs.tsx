"use client";

// 교무실 AI 비용 (12-30 사용자: "크레파스로 그림 그리는 1장 최소 비용, 선생님별로 답변 달아 줬을 때의 비용")

import { teacherFace } from "@/lib/teachers";
import { Card, ErrorBox, Loading, PageHead, Stat, useAdminGet } from "./kit";

type Unit = { won: number; calls: number; sum: number };
type Data = {
  days: number;
  krw: { rate: number; date: string };
  picture: Unit;
  replies: (Unit & { id: string; name: string })[];
  talk: Unit;
  total: number;
  limits: { pictures: number; picturesAll: number; diaries: number; talks: number };
  pack: { count: number; price: number };
};

/** 원: 답장처럼 1원도 안 되는 값은 소수 둘째 자리까지, 100원이 넘으면 반올림 */
function won(n: number): string {
  const digits = n === 0 || n >= 100 ? 0 : n >= 3 ? 1 : 2;
  return `${n.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}원`;
}

const from = (u: Unit, unit: string) => (u.calls ? `실제 ${u.calls.toLocaleString("ko-KR")}${unit} 평균` : "아직 기록이 없어 시험 값");

export default function Costs() {
  const { data, error, reload } = useAdminGet<Data>("/api/admin/costs");
  const head = <PageHead title="AI 비용" desc="AI 를 부를 때마다 나간 돈을 적어 두고, 한 번에 얼마인지 보여 줘요." />;
  if (error)
    return (
      <>
        {head}
        <ErrorBox msg={error} retry={reload} />
      </>
    );
  if (!data)
    return (
      <>
        {head}
        <Loading rows={2} />
      </>
    );

  const { picture, replies, talk, limits, pack } = data;
  const reply = replies.reduce((a, r) => a + r.won, 0) / replies.length;
  const person = picture.won * limits.pictures + reply * limits.diaries;

  return (
    <>
      {head}
      <div className="adm-stats four">
        <Stat label="크레파스 그림 1장" value={won(picture.won)} sub={picture.calls ? from(picture, "장") : "공식 단가로 계산한 최소 비용"} />
        <Stat label="선생님 답장 1번" value={won(reply)} sub="여섯 선생님 평균" />
        <Stat label="상담 한마디" value={won(talk.won)} sub={from(talk, "번")} />
        <Stat label={`최근 ${data.days}일 합계`} value={won(data.total)} sub={`그림 ${picture.calls}장 · 답장 ${replies.reduce((a, r) => a + r.calls, 0)}번`} />
      </div>

      <Card title="선생님별 답장 비용" aside={`최근 ${data.days}일`} className="adm-section">
        <div className="adm-table-wrap">
        <table className="adm-table fit">
          <thead>
            <tr>
              <th>선생님</th>
              <th className="num">답장 1번</th>
              <th className="num">횟수</th>
              <th className="num">합계</th>
            </tr>
          </thead>
          <tbody>
            {replies.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="adm-teacher">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={teacherFace(r.id, true)} alt="" width={32} height={32} />
                    <span>
                      <span className="adm-name">{r.name}</span>
                      <small>{r.calls ? "실제 평균" : "시험 값"}</small>
                    </span>
                  </span>
                </td>
                <td className="num">
                  <b>{won(r.won)}</b>
                </td>
                <td className="num">{r.calls.toLocaleString("ko-KR")}번</td>
                <td className="num">{won(r.sum)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Card>

      <Card title="이 값이면" className="adm-section">
        <dl className="adm-dl">
          <div>
            <dt>한 사람이 하루 한도를 다 쓰면</dt>
            <dd>
              약 {won(person)} (그림 {limits.pictures}번 · 답장 {limits.diaries}번)
            </dd>
          </div>
          <div>
            <dt>하루에 나갈 수 있는 그림값 최대</dt>
            <dd>
              약 {won(picture.won * limits.picturesAll)} (모두 합쳐 {limits.picturesAll}장에서 멈춤)
            </dd>
          </div>
          <div>
            <dt>
              유료 그림 {pack.count}장 {pack.price.toLocaleString("ko-KR")}원에 드는 그림값
            </dt>
            <dd>약 {won(picture.won * pack.count)}</dd>
          </div>
        </dl>
      </Card>

      <p className="adm-note adm-section">
        1달러 {data.krw.rate.toLocaleString("ko-KR")}원({data.krw.date})으로 바꾼 값이에요. 서버, 그림 보관함, 게시판 검사 AI 는 들어 있지 않아요.
        {!picture.calls && " 그림 최소 비용에는 화풍 참고 그림을 읽는 값이 빠져 있어요. 그림이 한 장이라도 그려지면 실제 값으로 바뀌어요."}
      </p>
    </>
  );
}
