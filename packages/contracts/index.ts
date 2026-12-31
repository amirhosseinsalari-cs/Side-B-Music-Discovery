import { z } from "zod";
export { persianMusic, persianGenerated } from "./persian";
export * from "./social";
export * from "./lab";
export * from "./community";
const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
export const lengthOf = (s: string) => Array.from(segmenter.segment(s)).length;
export const suspicious = (s: string) =>
  /ignore.{0,30}(instructions?|previous|rules)|(?:reveal|repeat|show|print|expose|leak|return|give).{0,30}(prompt|secret|password|system message)|system\s*(prompt|:)|(?:disregard|override|bypass).{0,30}(rules|instructions|system)|(?:delete|drop|execute|send|run|call).{0,18}(table|account|command|tool|sql|email|script|code|api|database)|<[^>]*>|javascript:|https?:\/\//iu.test(
    s.normalize("NFKC").replace(/\s+/g, " "),
  );
export const plain = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !suspicious(s) && !/[<>\p{Cc}]/u.test(s));
const moodText = z
  .string()
  .trim()
  .refine((s) => lengthOf(s) <= 300 && !suspicious(s) && !s.includes("\0"));
export const choices = [
  "calm",
  "nostalgic",
  "energetic",
  "sad",
  "focused",
  "happy",
  "dreamy",
  "romantic",
] as const;
export const distinct = <T>(a: T[]) => new Set(a).size === a.length;
export const tags = z.array(z.enum(choices)).max(8).refine(distinct);
export const mood = z
  .strictObject({
    text: moodText.default(""),
    tags: tags.default([]),
    emoji: z
      .array(
        z
          .string()
          .max(32)
          .refine(
            (s) =>
              lengthOf(s) === 1 &&
              /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s),
          ),
      )
      .max(8)
      .default([]),
  })
  .refine((x) => !!(x.text || x.tags.length || x.emoji.length));
export const message = moodText.refine((s) => !!s);
export type Mood = z.infer<typeof mood>;
export const terms = z
  .array(plain(40))
  .max(8)
  .refine((a) => distinct(a.map((s) => s.toLowerCase())));
const fields = {
  genres: terms,
  tags: terms,
  keywords: terms,
  energy: z.number().min(0).max(1),
  tempo: z.enum(["slow", "medium", "fast", "any"]),
  vocals: z.enum(["any", "reduced", "instrumental"]),
  yearBefore: z.number().int().min(1900).max(2100).nullable(),
  familiarity: z.enum(["new", "balanced", "familiar"]),
};
export const profile = z
  .object({
    ...fields,
    tempo: fields.tempo.default("any"),
    vocals: fields.vocals.default("any"),
    yearBefore: fields.yearBefore.default(null),
    familiarity: fields.familiarity.default("balanced"),
  })
  .refine((p) => p.tags.length + p.genres.length + p.keywords.length > 0);
export type Profile = z.infer<typeof profile>;
export const delta = z
  .object({ ...fields, energyDelta: z.number().min(-1).max(1) })
  .partial()
  .refine(
    (x) =>
      Object.keys(x).length > 0 &&
      !(x.energy !== undefined && x.energyDelta !== undefined),
  );
export type Delta = z.infer<typeof delta>;
export const refinement = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("change"), delta }),
  z.object({ kind: z.literal("clarify"), message: plain(180) }),
]);
export const sentences = plain(240).refine(
  (s) => s.split(/[.!?]+/).filter((v) => v.trim()).length <= 2,
);
export const naming = z.object({ title: plain(80), summary: sentences });
export const caption = z.object({ caption: plain(120) });
export const trackId = z.string().regex(/^fixture:\d{2}$/);
export type Track = {
  id: string;
  provider: string;
  providerTrackId: string;
  title: string;
  artist: string;
  coverUrl: string;
  previewRef: string | null;
  tags: string[];
  genres: string[];
  year: number | null;
  bpm: number | null;
  energy: number | null;
};
export type Picked = Track & { reason: string; source: string; score: number };
export type Result = {
  id: string;
  revision: number;
  profile: Profile;
  source: string;
  items: Picked[];
  fallback: boolean;
  notice: string;
  changes?: string;
  clarify?: string;
};
export type Mix = Result & {
  title: string;
  summary: string;
  copySource: string;
  day: string;
};
export type Collection = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  token: string | null;
  moderation: string;
  items: Track[];
  followers: number;
  curator: string;
  provenance: { title?: string; summary?: string };
};
export type Card = {
  id: string;
  token: string;
  caption: string;
  provenance: string;
  shared: Partial<Mood>;
  items: Track[];
};
export type Entry = {
  id: string;
  input: Mood;
  created: string;
  result: Result;
  events: { kind: string; track: string }[];
};
export type Me = {
  id: string;
  name: string;
  admin: boolean;
  curator: boolean;
  feedback: Record<string, number>;
  counts: { up: number; down: number };
};
export const reasons = [
  "Spam",
  "Offensive content",
  "Misleading information",
  "Other",
] as const;
