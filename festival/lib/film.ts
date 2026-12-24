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
    label: "성자 예수님의 은혜",
    ghost: "Grace",
    line: "십자가에서 우리 죄를\n대속하신 예수님은",
    accent: "사흘 만에 부활하셨습니다.",
    tone: "ink",
  },
  {
    label: "성령 하나님의 인치심",
    ghost: "Seal",
    line: "이 복음을 듣고 믿은 우리를",
    accent: "성령 하나님께서 인치셨습니다.",
    tone: "red",
  },
  {
    label: "우리의 부르심",
    ghost: "One",
    line: "하나님은 서로 다른 우리를",
    accent: "한 몸 된 교회로 부르셨습니다.",
    tone: "ivory",
  },
  {
    label: "우리에게 오신 예수님을 함께 기뻐합니다.",
    ghost: "2026",
    line: "NAMU",
    accent: "CROSSMAS",
    tone: "red",
  },
];
// Scenes 1–9 take 10 units each; the title stays longer, then the film fades out.
export const titleHold = 30;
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
