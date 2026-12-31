import { z } from "zod";
export const reactions = [
  "❤️",
  "🔥",
  "🥹",
  "🎧",
  "🌙",
  "💔",
  "💎",
  "🎯",
] as const;
export const accents = ["mango", "lagoon", "plum", "rose", "night"] as const;
export const gameMoods = ["😌", "🌧️", "💔", "🔥", "🥰", "☀️"] as const;
export const alerts = [
  "like",
  "follow",
  "request",
  "accept",
  "message",
  "reply",
] as const;
export const quotas = {
  free: { requests: 3, messages: 50 },
  pro: { requests: 15, messages: null },
};
export const genres = [
  "Persian pop",
  "Persian rap",
  "Persian traditional",
  "Indie",
  "Electronic",
  "Rock",
  "Classical",
  "Jazz",
  "Pop",
  "Metal",
  "Folk",
  "Hip-hop",
  "Ambient",
  "Soul",
  "Dance",
  "Acoustic",
] as const;
export const profileSettings = z.strictObject({
  alias: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[^<>@\p{Cc}]+$/u),
  bio: z
    .string()
    .trim()
    .max(160)
    .regex(/^[^<>\p{Cc}]*$/u),
  accent: z.enum(accents),
  genres: z
    .array(z.enum(genres))
    .max(6)
    .refine((v) => new Set(v).size === v.length),
  vibe: z.enum([
    "",
    "🌙",
    "😌",
    "🌧️",
    "💔",
    "🔥",
    "🥰",
    "📚",
    "☀️",
    "🎧",
    "✨",
  ]),
  pin: z
    .string()
    .regex(/^fixture:\d{2}$/)
    .nullable(),
  listed: z.boolean(),
  requests: z.boolean(),
});
export type Settings = z.infer<typeof profileSettings>;
export type Song = {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  tags: string[];
  genres: string[];
};
export type Person = Settings & {
  id: string;
  photo: string | null;
  pro: boolean;
  following: boolean;
  followers: number;
};
export type AlertKind = (typeof alerts)[number];
export type Alert = {
  id: string;
  kind: AlertKind;
  label: string | null;
  actor: string;
  alias: string;
  href: string;
  symbol: string;
  seen: boolean;
  updated: string;
};
export type Inbox = {
  quiet: boolean;
  muted: AlertKind[];
  events: Alert[];
  unread: number;
  messages: number;
};
export type Counts = {
  mine: string | null;
  counts: Record<string, number>;
  own: boolean;
};
export type Post = {
  tracks: string[] | null;
  region: string | null;
  suggestions: { id: string; track: string }[];
  id: string;
  owner: string;
  track: string;
  caption: string;
  created: string;
  kind: "pick" | "story" | "daily";
  day: string;
};
export type Chat = {
  id: string;
  peer: string;
  status: "pending" | "accepted";
  incoming: boolean;
  intro: string | null;
  unread: number;
  changed: string;
};
export type Letter = {
  id: string;
  sender: string;
  body: string;
  song: string | null;
  created: string;
  challenge: {
    second: string;
    third: string;
    mood: string | null;
    guess: string | null;
  } | null;
  isGuess: boolean;
};
export type Social = {
  me: Person;
  people: Person[];
  posts: Post[];
  chats: Chat[];
  songs: Song[];
  usage: { requests: number; messages: number };
  day: string;
  blocked: { id: string; alias: string }[];
  likes: Record<string, Counts>;
};
