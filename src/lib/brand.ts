// 앱 이름은 여기 한 곳 (12-30 사용자: "어른의 그림일기로 변경". 예전 이름 = 참 잘했어요 · 어른이 그림일기).
// '참 잘했어요'는 이제 앱 이름이 아니라 선생님 도장 이름으로만 쓴다 (lib/stamps.ts · lib/social.ts REACTIONS).
// 이름을 또 바꾸면 여기와, 글자로 따로 적힌 src/app/opengraph-image.alt.txt · README.md · CLAUDE.md · docs/개인정보처리방침-초안.md 를 고치고
// 링크 미리보기 그림을 다시 찍는다 (node scripts/og-image.mjs)

export const APP_NAME = "어른의 그림일기";

/** 표지·머리의 영어 제목 */
export const APP_NAME_EN = "MY PICTURE DIARY";

/** 표지 제목 두 덩어리: 손으로 써 넣은 "어른의" + 인쇄된 동그라미 "그림일기" */
export const [NAME_WHO, NAME_BOOK] = APP_NAME.split(" ");

/** 브라우저 탭 제목: "우리 반 · 어른의 그림일기" */
export const pageTitle = (page: string) => `${page} · ${APP_NAME}`;
