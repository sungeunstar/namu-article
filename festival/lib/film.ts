import type { Film } from "./model";
export const scenes = [
  {
    label: "성탄의 의미",
    ghost: "What is",
    line: "What is",
    accent: "Christmas?",
    tone: "ink",
  },
  {
    label: "그 밤보다 먼저",
    ghost: "Love",
    line: "베들레헴에 별이 뜨기 전부터",
    accent: "하나님은 우리를 사랑하셨습니다.",
    tone: "ivory",
  },
  {
    label: "성부 하나님의 사랑",
    ghost: "Before",
    line: "성부 하나님은 죄로 인해\n멀어진 우리를 위해",
    accent: "예수 그리스도를 보내 주셨습니다.",
    tone: "red",
  },
  {
    label: "베들레헴의 밤",
    ghost: "Manger",
    line: "마침내 아기로 오신\n성자 예수님께서",
    accent: "구유에 누우셨습니다.",
    tone: "ink",
  },
  {
    label: "구유에서",
    ghost: "From",
    line: "구유에서 시작된 그 길은",
    accent: "어디까지 이어졌을까요?",
    tone: "ivory",
  },
  {
    label: "십자가까지",
    ghost: "Grace",
    line: "To the",
    accent: "Cross.",
    tone: "red",
  },
  {
    label: "십자가와 부활",
    ghost: "Grace",
    line: "우리 죄를 대신해\n십자가에서 죽으신 예수님은",
    accent: "사흘 만에 다시 살아나셨습니다.",
    tone: "ink",
  },
  {
    label: "믿음",
    ghost: "Faith",
    line: "우리가 예수 그리스도를 믿을 때",
    accent: "하나님은 우리에게\n성령을 주셨습니다.",
    tone: "red",
  },
  {
    label: "그리스도와 하나 되어",
    ghost: "One",
    line: "성령님은 우리를\n살아 계신 예수님과",
    accent: "하나 되게 하셨습니다.",
    tone: "ink",
  },
  {
    label: "하나님 나라의 회복",
    ghost: "Kingdom",
    line: "죄로 인해 무너졌던 하나님 나라가",
    accent: "우리 가운데 회복되어 갑니다.",
    tone: "pine",
  },
  {
    label: "한 몸 된 교회",
    ghost: "Church",
    line: "이제 우리는 그리스도 안에서",
    accent: "한 몸 된 교회로 살아갑니다.",
    tone: "ink",
  },
  {
    label: "성탄의 기쁨",
    ghost: "Joy",
    line: "이 모든 은혜의 시작,",
    accent: "우리에게 오신 예수님을\n함께 기뻐합니다.",
    tone: "red",
  },
  {
    label: "2026년 12월 25일",
    ghost: "2026",
    line: "NAMU",
    accent: "CROSSMAS",
    tone: "red",
  },
];
// 12 chapters of 7.5 seconds plus a 30-second title in the 120-second loop.
export const titleHold = 40;
export const filmUnits = (scenes.length - 1) * 10 + titleHold;
export const fadeOutAt = filmUnits - 5;
export function position(data: Film) {
  const f = data.film;
  const elapsed =
    data.serverTime - f.anchor + (performance.now() - data.received) / 1000;
  const total = f.position + (f.playing ? Math.max(0, elapsed) : 0);
  return f.playing && f.loop ? total % f.duration : Math.min(f.duration, total);
}
export function indexAt(seconds: number, duration: number) {
  return Math.min(
    scenes.length - 1,
    Math.floor((seconds * filmUnits) / duration / 10 + 0.00001),
  );
}
export function time(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
