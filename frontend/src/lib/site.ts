export const SITE = {
  name: "PLaiStop",
  description: "타이어 옆면의 숫자를 넣으면 AI가 추천한 타이어를 공식 젖은 노면 등급으로 비교합니다.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  keaAsOf: "2026-04-20",
};

/** 공식 파일에서 AI 추천 모델이 많이 나오는 규격. */
export const COMMON_SIZES = ["245/45R19", "235/55R19", "225/55R18", "245/45R20", "235/45R18", "235/60R18"];
