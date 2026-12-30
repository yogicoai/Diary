// 선생님 6명 (11-19 사용자: "담임 선생님 시스템 — Typecast 로 목소리, 얼굴도 만들어서 반마다 담임을 정하고,
// 담임마다 성격이 다르게 대답, 학생주임 선생님 같은"). 고른 안: 6명 · 내 담임 + 반 담임 · 목소리는 개발 서버 먼저 · 얼굴은 GPT 크레파스 화풍.
//
// 순서 고정 목록: 일기(teacherId)·이름표(teacher)·반(teacher)이 id 로 참조한다. id 를 바꾸거나 지우지 말고 새 선생님은 끝에.
// 얼굴 = public/teachers/<id>.webp (480, 고르는 칸·반 화면) · <id>-s.webp (160 얼굴 둘레, 답장 옆·카드)
//   후보 만들기·바꾸기: scripts/gpt-teacher.mjs (scripts/teacher-faces.json)
// 성격(Claude 프롬프트)·목소리(Typecast)는 서버에만: lib/server/teacherPersona.ts

export type TeacherId = "homeroom" | "dean" | "principal" | "pe" | "art" | "nurse";

export type Teacher = {
  id: TeacherId;
  name: string; // 답장 옆에 쓰는 이름
  tag: string; // 고르는 칸 한 줄 소개
  sample: string; // 고르는 칸 답장 예시 (빨간 펜)
  hello: string; // 상담하러 가면 먼저 건네는 말 (components/TalkPage)
  /** Claude 를 못 부를 때(동의 안 함·키 없음) 이 선생님 말투의 기본 답장. 슬프거나 지친 날은 lib/teacher.ts 가 다정한 줄로 바꾼다 */
  fallback: string[];
};

export const TEACHERS: Teacher[] = [
  {
    id: "homeroom",
    name: "담임 선생님",
    tag: "재치 있고 다정해요",
    sample: "붕어빵 세 마리 구조 성공! 꼬리는 누구 몫이었나요?",
    hello: "어서 와요, 여기 앉아요. 그동안 낸 일기 잘 읽었어요. 요즘은 어때요?",
    fallback: [], // 담임은 lib/teacher.ts 의 이야기 갈래별 답장을 그대로 쓴다
  },
  {
    id: "dean",
    name: "학생주임 선생님",
    tag: "무섭게 말하고 결국 칭찬해요",
    sample: "군것질 적발! 슈크림은 압수… 아니, 이번만 봐줄게요.",
    hello: "거기 학생, 이리 와 앉아요! …혼내려는 거 아니에요. 요즘 어떻게 지내요?",
    fallback: [
      "숙제 검사 결과… 통과! 표정 관리가 안 되네요.",
      "벌점 대신 상점 하나 줄게요. 오늘만이에요!",
      "지각 없이 낸 일기, 학생주임도 인정합니다.",
      "복장 검사보다 꼼꼼히 읽었어요. 합격이에요.",
    ],
  },
  {
    id: "principal",
    name: "교장 선생님",
    tag: "조회 시간 훈화처럼 거창해요",
    sample: "에~ 이 떡볶이 일기는 우리 학교의 자랑입니다. 이상!",
    hello: "에~ 교장실까지 오느라 수고했습니다. 편하게 앉으세요. 요즘 어떻습니까?",
    fallback: [
      "에~ 오늘 이 일기는 우리 학교의 자랑입니다.",
      "에~ 짧게 말하겠습니다. 참 잘했습니다. 이상!",
      "에~ 이 일기를 보니 우리 학교의 미래가 밝습니다.",
      "에~ 마지막으로 한 말씀만 더… 최고입니다.",
    ],
  },
  {
    id: "pe",
    name: "체육 선생님",
    tag: "호루라기 불며 힘차게 응원해요",
    sample: "퇴근길 완주 성공! 내일은 한 바퀴 더 가 봐요.",
    hello: "왔어요? 운동장 한 바퀴 돌면서 이야기해요. 요즘 컨디션 어때요?",
    fallback: [
      "좋아요, 오늘 하루 완주! 내일도 힘차게 출발해요.",
      "삑! 일기 쓰기 1등으로 골인했어요.",
      "준비 운동은 끝났어요. 내일은 한 바퀴 더!",
      "숨 한번 크게 쉬고, 오늘도 잘 달렸어요.",
    ],
  },
  {
    id: "art",
    name: "미술 선생님",
    tag: "그림부터 작품처럼 감상해요",
    sample: "퇴근길 노을을 그렸다니, 미술실 벽에 걸어 둘래요.",
    hello: "어서 와요. 요즘 하루하루를 색으로 치면 무슨 색이에요?",
    fallback: [
      "이 일기 앞에 한참 서 있고 싶어요. 따뜻한 작품이에요.",
      "크레파스 선 하나하나에 오늘이 담겼네요.",
      "미술실 벽에 걸어 두고 싶은 하루예요.",
      "오늘을 그림으로 남긴 마음이 예뻐요.",
    ],
  },
  {
    id: "nurse",
    name: "보건 선생님",
    tag: "지친 날 살뜰히 챙겨 줘요",
    sample: "오늘 처방은 따뜻한 물 한 잔과 일찍 자기예요.",
    hello: "보건실에 잘 왔어요. 따뜻한 차 한 잔 줄게요. 요즘 몸도 마음도 괜찮아요?",
    fallback: [
      "오늘 처방은 따뜻한 물 한 잔과 일찍 자기예요.",
      "어디 아픈 데는 없죠? 무리하지 말고 쉬어요.",
      "보건실 침대는 늘 비워 둘게요. 수고했어요.",
      "마음에도 반창고 하나 붙여 줄게요.",
    ],
  },
];

export const DEFAULT_TEACHER: TeacherId = "homeroom";
export const TEACHER_IDS = TEACHERS.map((t) => t.id) as [TeacherId, ...TeacherId[]];

/** 모르는 id·없으면 담임 선생님 (예전 일기는 teacherId 가 없다) */
export function teacherById(id: string | null | undefined): Teacher {
  return TEACHERS.find((t) => t.id === id) ?? TEACHERS[0];
}

/** 저장할 수 있는 id 만 (서버·화면 둘 다) */
export function cleanTeacher(id: unknown): TeacherId | null {
  return typeof id === "string" && TEACHERS.some((t) => t.id === id) ? (id as TeacherId) : null;
}

/** 얼굴 그림 주소. small = 얼굴 둘레만 (답장 옆·카드) */
export function teacherFace(id: string | null | undefined, small = false): string {
  return `/teachers/${teacherById(id).id}${small ? "-s" : ""}.webp`;
}

/* ---------- 내 담임 (이 기기): 손님도 고를 수 있게. 로그인하면 이름표(UserDoc.teacher)가 먼저 ---------- */
const MINE_KEY = "chamjal.teacher";

export function localTeacher(): TeacherId | null {
  try {
    return cleanTeacher(localStorage.getItem(MINE_KEY));
  } catch {
    return null;
  }
}

export function setLocalTeacher(id: TeacherId) {
  try {
    localStorage.setItem(MINE_KEY, id);
  } catch {
    /* 저장 못 하면 이번만 */
  }
}

/** 내 담임: 이름표에 정한 선생님 → 이 기기에서 고른 선생님 → 담임 선생님 */
export function myTeacher(meTeacher: string | null | undefined): TeacherId {
  return cleanTeacher(meTeacher) ?? localTeacher() ?? DEFAULT_TEACHER;
}
