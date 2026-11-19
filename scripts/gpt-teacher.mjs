// 선생님 얼굴 후보 만들기 (11-19 사용자: "담임 선생님 시스템 — 얼굴도 만들어 줘서", GPT 크레파스 화풍으로)
//
//   node --env-file=.env.local scripts/gpt-teacher.mjs [id ...] [--n 3]
//
// - scripts/teacher-faces.json 의 선생님마다 후보 n 장 (gpt-image-2 중간 품질 1024×1024, 장당 약 0.04달러)
// - 그림칸 배경과 같은 크레파스 참고 그림(drafts/bg/_ref-original.png)을 같이 보낸다
// - 후보는 drafts/teachers/<id>-<k>.png (git 제외) + 한눈에 보기 drafts/teachers/_sheet.png
// - 고른 뒤 앱에 넣기: node scripts/gpt-teacher.mjs --pick homeroom=2 dean=1 … → public/teachers/<id>.webp (480) · <id>-s.webp (128)
import fs from "node:fs";
import sharp from "sharp";

const OUT = "drafts/teachers";
const REF = "drafts/bg/_ref-original.png";
const spec = JSON.parse(fs.readFileSync("scripts/teacher-faces.json", "utf8"));
const args = process.argv.slice(2);

// ---------- 고른 후보를 앱에 넣기
if (args[0] === "--pick") {
  fs.mkdirSync("public/teachers", { recursive: true });
  for (const p of args.slice(1)) {
    const [id, k] = p.split("=");
    const src = `${OUT}/${id}-${k}.png`;
    if (!fs.existsSync(src)) throw new Error(`없는 후보: ${src}`);
    await sharp(src).resize(480, 480).webp({ quality: 82 }).toFile(`public/teachers/${id}.webp`);
    // 작은 동그라미(답장 옆 얼굴·카드)는 얼굴 둘레만: 가운데 위쪽 64% 네모
    const { width = 1024 } = await sharp(src).metadata();
    const side = Math.round(width * 0.64);
    await sharp(src)
      .extract({ left: Math.round((width - side) / 2), top: Math.round(width * 0.02), width: side, height: side })
      .resize(160, 160)
      .webp({ quality: 80 })
      .toFile(`public/teachers/${id}-s.webp`);
    console.log(`✓ ${id} ← 후보 ${k}`);
  }
  process.exit(0);
}

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) throw new Error("OPENAI_API_KEY 가 없어요 (--env-file=.env.local 확인)");
const nAt = args.indexOf("--n");
const N = nAt >= 0 ? Number(args[nAt + 1]) : 3;
const only = args.filter((a, i) => a !== "--n" && i !== nAt + 1);
const items = spec.items.filter((it) => only.length === 0 || only.includes(it.id));
fs.mkdirSync(OUT, { recursive: true });

let totalOut = 0;
await Promise.all(
  items.map(async (it) => {
    const prompt = `${spec.common}\n\nThe teacher: ${it.who}.`;
    const form = new FormData();
    for (const [k, v] of Object.entries({ model: "gpt-image-2", prompt, size: "1024x1024", quality: "medium", n: String(N), output_format: "png" })) form.append(k, v);
    form.append("image[]", new Blob([fs.readFileSync(REF)], { type: "image/png" }), "ref.png");
    const res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${KEY}` }, body: form });
    if (!res.ok) {
      console.log(`✖ ${it.id} ${res.status} ${(await res.text()).slice(0, 240)}`);
      return;
    }
    const data = await res.json();
    data.data.forEach((d, i) => fs.writeFileSync(`${OUT}/${it.id}-${i + 1}.png`, Buffer.from(d.b64_json, "base64")));
    fs.writeFileSync(`${OUT}/${it.id}.prompt.txt`, `gpt-image-2 medium ×${N}\n\n${prompt}\n`);
    totalOut += data.usage?.output_tokens ?? 0;
    console.log(`✓ ${it.id} 후보 ${data.data.length}장 (출력 토큰 ${data.usage?.output_tokens ?? "?"})`);
  }),
);
console.log(`출력 토큰 합계 ${totalOut} · 출력만 약 $${((totalOut * 30) / 1e6).toFixed(3)}`);

// 한눈에 보기: 줄마다 선생님 한 명, 후보 1·2·3
const rows = spec.items.filter((it) => fs.existsSync(`${OUT}/${it.id}-1.png`));
const S = 300;
const tiles = [];
for (const [r, it] of rows.entries()) {
  for (let k = 1; k <= N; k++) {
    const f = `${OUT}/${it.id}-${k}.png`;
    if (fs.existsSync(f)) tiles.push({ input: await sharp(f).resize(S, S).toBuffer(), left: (k - 1) * (S + 10), top: r * (S + 10) });
  }
}
await sharp({ create: { width: N * (S + 10), height: rows.length * (S + 10), channels: 3, background: "#ffffff" } })
  .composite(tiles)
  .png()
  .toFile(`${OUT}/_sheet.png`);
console.log(`한눈에 보기: ${OUT}/_sheet.png`);
