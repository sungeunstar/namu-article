import type { Film } from "./model";

// Scene starts in seconds on the 120-second master. Preview scales the same clock.
export const scenes = [
  {
    start: 0,
    label: "성탄의 의미",
    line: "What is",
    accent: "Christmas?",
    side: "center",
  },
  {
    start: 5,
    label: "창조",
    line: "태초에 하나님은 세상을 창조하시고",
    accent: "하나님 나라를 세우셨습니다.",
    side: "right",
  },
  {
    start: 11.5,
    label: "타락",
    line: "그러나 우리는\n하나님의 다스림을 거부하고",
    accent: "하나님 나라에서 쫓겨났습니다.",
    side: "right",
  },
  {
    start: 19,
    label: "약속",
    line: "그런 우리를 하나님은 버리지 않으시고",
    accent: "구원자를 보내실 것을\n약속하셨습니다.",
    side: "left",
  },
  {
    start: 26,
    label: "성탄",
    line: "그리고 마침내\n베들레헴의 작은 구유에",
    accent: "하나님의 아들이 오셨습니다.",
    side: "right",
  },
  {
    start: 33.5,
    label: "구유에서 십자가까지",
    line: "From the Manger",
    accent: "To the Cross.",
    side: "right",
  },
  {
    start: 38,
    label: "십자가와 부활",
    line: "우리가 받아야 할 죄의 형벌을\n대신 받으신 예수님은",
    accent: "사흘 만에 다시 살아나셨습니다.",
    side: "left",
  },
  {
    start: 47,
    label: "우리의 주님",
    line: "하늘에 오르신 예수님은",
    accent: "약속하신 성령을 보내셨습니다.",
    side: "left",
  },
  {
    start: 53,
    label: "그리스도와의 연합",
    line: "우리가 예수 그리스도를 믿을 때",
    accent: "성령님은 우리를 그리스도와\n하나 되게 하십니다.",
    side: "right",
  },
  {
    start: 61.5,
    label: "이미 임한 하나님 나라",
    line: "우리는 그리스도 안에서",
    accent: "이미 임한 하나님 나라의\n복을 누립니다.",
    side: "right",
  },
  {
    start: 68,
    label: "한 몸 된 교회",
    line: "그리스도의 몸 된 교회로서",
    accent: "서로 사랑하고 섬기며\n살아갑니다.",
    side: "left",
  },
  {
    start: 74.5,
    label: "다시 오실 예수님",
    line: "우리를 위해 이 땅에 오신 예수님은",
    accent: "다시 오셔서 하나님 나라를\n완성하실 것입니다.",
    side: "left",
  },
  {
    start: 83,
    label: "성탄의 기쁨",
    line: "우리에게 오신 주님을 기뻐하며",
    accent: "다시 오실 주님을 기다립니다.",
    side: "center",
  },
  {
    start: 90,
    label: "엔딩",
    line: "NAMU",
    accent: "CROSSMAS 2026",
    side: "center",
  },
] as const;
export const filmLength = 120;
export const finale = scenes.length - 1;

export function frameAt(seconds: number) {
  let index = 0;
  while (index < finale && seconds >= scenes[index + 1].start) index++;
  const start = scenes[index].start;
  const duration = (scenes[index + 1]?.start ?? filmLength) - start;
  return { index, phase: (seconds - start) / duration, duration };
}

export function position(data: Film) {
  const f = data.film;
  const elapsed =
    data.serverTime - f.anchor + (performance.now() - data.received) / 1000;
  const total = f.position + (f.playing ? Math.max(0, elapsed) : 0);
  return f.playing && f.loop ? total % f.duration : Math.min(f.duration, total);
}
export function time(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
