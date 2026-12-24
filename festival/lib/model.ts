import { z } from "zod";
export const categories = ["응원", "감사", "칭찬", "MC에게 한마디"] as const;
export const modes = {
  opening: "오프닝",
  performance: "공연 소개",
  messages: "메시지",
  gift: "마니또",
  secret: "특별무대",
  closing: "클로징",
};
export const symbols = ["하트", "박수", "웃음"] as const;
export const reactionEmoji = { 하트: "❤️", 박수: "👏", 웃음: "😂" } as const;
const mode = z.enum(
  Object.keys(modes) as [keyof typeof modes, ...(keyof typeof modes)[]],
);
const line = (n: number) =>
  z
    .string()
    .trim()
    .max(n)
    .refine((v) => !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(v));
const required = (n: number) =>
  line(n).refine((v) => v.replace(/[\p{Cf}\s]/gu, "").length > 0);
const cue = z.object({
  id: z.uuid().optional(),
  name: required(40),
  mode,
  kind: line(24),
  song: line(60),
});
const status = z.enum(["pending", "approved", "rejected"]);
const control = z.object({
  op: z.literal("control"),
  revision: z.number().int().positive(),
  cues: z.array(cue).min(1).max(100),
  pos: z.number().int().nonnegative(),
  mode,
  accepting: z.boolean(),
  showing: z.boolean(),
  reactions: z.boolean(),
  featured: z.uuid().nullable(),
  reveal: line(40),
});
export const command = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("step"),
    revision: z.number().int().positive(),
    delta: z.union([z.literal(-1), z.literal(1)]),
    key: z.string().max(128),
  }),
  z.object({ op: z.literal("login"), password: z.string().min(1).max(256) }),
  z.object({ op: z.literal("logout") }),
  z.object({ op: z.literal("phone"), enabled: z.boolean() }),
  z.object({
    op: z.literal("send"),
    slideId: z.uuid().optional(),
    author: required(20),
    body: required(200),
    category: z.enum(categories),
    device: z.uuid(),
  }),
  z.object({
    op: z.literal("react"),
    slideId: z.uuid().optional(),
    symbol: z.enum(symbols),
    device: z.uuid(),
  }),
  z.object({
    op: z.literal("moderate"),
    id: z.uuid(),
    from: status,
    status: z.enum(["approved", "rejected", "delete"]),
  }),
  z.object({
    op: z.literal("film"),
    revision: z.number().int().positive(),
    action: z.enum([
      "play",
      "pause",
      "loop",
      "restart",
      "stop",
      "next",
      "previous",
    ]),
    duration: z.number().min(18).max(1800),
  }),
  control,
]);
export type Cue = z.infer<typeof cue>;
export type State = Omit<z.infer<typeof control>, "op">;
export type Letter = {
  id: string;
  author: string;
  category: (typeof categories)[number];
  body: string;
  status: z.infer<typeof status>;
};
export type Film = {
  film: {
    playing: boolean;
    loop?: boolean;
    duration: number;
    position: number;
    anchor: number;
  };
  serverTime: number;
  received: number;
};
export type Admin = State &
  Film & {
    directAdmin: boolean;
    letters: Letter[];
    phoneAvailable?: boolean;
    phoneUrl?: string;
    phoneSeen?: boolean;
  };
export type Guest = Pick<
  State,
  "mode" | "accepting" | "showing" | "reactions" | "reveal"
> & { cue: Cue | null; slideId: string; pos: number; total: number };
export type Pulse = { stamp: string; symbol: (typeof symbols)[number] | null };
export type Screen = Guest &
  Film & {
    phoneUrl?: string;
    revision: number;
    featured: string | null;
    letters: Letter[];
    pulse: Pulse;
  };
