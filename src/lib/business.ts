// 판매 설정 한곳. 결제가 붙기 전까지는 반응만 모은다.
// 11-09 사용자: "대신 그려 줘"(AI 그림 크레딧)는 뺀다 — 그림은 본인이 그린다.
// 팔 것: 배경 팩·스티커 팩, 그림일기 책, 아이 목소리 읽기·영상 (docs/revenue/수익구조.md)

export const SALES_READY = false; // true 가 되면 실제 결제 흐름으로 바뀐다

// 아이 목소리 읽어 주기 (Typecast — 읽는 글자만큼 돈이 든다). 무료판에선 끈다
// (11-10 사용자: "무료 버전으로 풀 거라 그 부분까지 쓰면 우리 쪽 손해"). 꺼져 있으면 서버가 Typecast 를 부르지 않고,
// 소리 내어 읽기 단추와 가입할 때 남자아이·여자아이 고르기도 안 보인다. 유료판에서 켜려면 true + 이 앱 전용 TYPECAST_API_KEY.
export const READ_ALOUD = false;

// 선생님 목소리 (11-19 담임 선생님 시스템, Typecast): 도장 받은 뒤 답장 한 줄만 그 선생님 목소리로 (한 줄 약 45크레딧).
// 사용자 결정 "개발 서버에서 먼저": 개발 서버(next dev) + TYPECAST_API_KEY 일 때만 켜진다 (npm run dev:mem -- --voice ../todo/.env.local).
// 배포 사이트는 이 앱 전용 Typecast 키가 생기면 live = true (+ Vercel 에 TYPECAST_API_KEY)
export const TEACHER_VOICE = { live: false };

// 하루에 쓸 수 있는 일기 (12-30 사용자: "무료로 풀 거라 하루에 일기 2회까지"). 밀린 숙제도 쓴 날로 센다. 지우면 그만큼 다시 쓸 수 있다.
// 개발 서버(next dev)에선 막지 않는다 (시험하느라 계속 써야 해서 — 그림·상담과 같다)
export const DIARY_PER_DAY = 2;

// AI 그림 = 일기 글로 크레파스 그림 그려 받기 (11-11 클라이언트 피드백 "글을 쓰면 AI 가 그림을", 사용자 결정: GPT 낮은 품질).
// 11-12 부터 그림은 AI 하나로: 글을 쓰면 AI 가 1차 그림 → 부족한 건 크레파스로 2차 완성. 이름표 있는 사람만 하루 perDay 번, 다시 그리는 것까지
// (12-30 사용자 "수정까지 해서 한 사람당 3회씩만"). 하루 전체 dailyCap 장이 넘으면 그날은 멈춘다 (lib/server/picture.ts). 한 장에 드는 돈은 교무실 → AI 비용.
// 개발 서버(next dev)에선 한 사람 횟수를 세지 않는다 (11-12 사용자 "개발단에서는 무한으로, 테스트니까") — dailyCap 은 그대로
export const AI_PICTURE = { perDay: 3, dailyCap: 300 };

// 선생님과 상담하기 (12-30 사용자: "30일 가면 선생님이랑 상담하는 게 생기는 거야"): days 일 연속(한 달 개근상)이면 열리는 보너스.
// 한 번 열리면 계속 열려 있고 하루 perDay 번까지 주고받는다 (12-30 사용자 "서로 주고받는 대화가 최대 10번"). 한마디에 드는 돈은 교무실 → AI 비용
export const TEACHER_TALK = { days: 30, perDay: 10 };

// 유료로 바꿀 때의 값 (12-30 사용자: "AI 그림 5장 2,900원, 지금은 무료로 사람을 모음"). SALES_READY 전에는 교무실 AI 비용에만 보인다.
// 유료로 켤 때는 무료 하루 3번(perDay)도 같이 줄여야 한다 — 매일 3장이 공짜면 5장을 살 까닭이 없다
export const PICTURE_PACK = { count: 5, price: 2900 };

// 그림칸 배경 고르기 (배경 그림·내 그림 가져오기·나 → 기본 설정 '새 일기의 처음 배경').
// 11-12 사용자 "AI 그려 주고 거기에 붙이는 거니까" → 그림은 AI 하나로 가고 배경 고르기는 화면에서만 감춘다.
// 예전 일기의 배경·배경 파일은 그대로 보인다. 되살리려면 true
export const BG_PICKER = false;

// 베타 (11-10 사용자: "서버 올릴 땐 그냥 개발자 모드 활성화", "베타라 이후 없앨 것"): 배포한 서버(운영 빌드)에서
// "이름만 적고 시작하기"(개발용 로그인)를 열고, 처음 온 사람은 예제 일기장(fe = 3학년 8반 길동)으로 로그인된 채 둘러본다(읽기만).
// 환경변수 없이 배포하면 켜진다. 로컬 개발 서버(next dev)는 꺼진 채 (인트로 시험). 환경변수 BETA=1/0 이 있으면 그게 먼저.
// 정식 출시 전에 false (docs/ROADMAP.md '출시 전에 꼭 할 것') — 자세한 규칙은 lib/server/beta.ts
export const BETA = true;

// 실물 그림일기 책: 50장이 한 권. 가격은 인쇄 견적 전 가설
export const BOOK = { pages: 50, priceFrom: 24900, priceTo: 29900 };

export function won(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}
