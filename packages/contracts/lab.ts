import type { Track } from "./index";
export type Pressing = {
  id: string;
  tracks: string[];
  start: string;
  end: string;
  opens: string | null;
  note: string | null;
};
export type LabCard = {
  id: string;
  token: string;
  open: boolean;
  tracks: string[];
  suggestions: { id: string; track: string }[];
};
export type LabData = {
  catalog: Track[];
  today: string;
  records: Pressing[];
  cards: LabCard[];
  sessions: { id: string; created: string; tags: string[]; tracks: string[] }[];
};
export const coordinates = {
  calm: [0.65, 0.25],
  nostalgic: [0.39, 0.4],
  energetic: [0.8, 0.91],
  sad: [0.08, 0.18],
  focused: [0.48, 0.46],
  happy: [0.98, 0.8],
  dreamy: [0.43, 0.32],
  romantic: [0.72, 0.52],
} as const;
export type Feeling = keyof typeof coordinates;
export const modes = Object.keys(coordinates) as Feeling[];
export function feeling(s: string): Feeling {
  return modes.find((m) => s === m) ?? "dreamy";
}
export function journey(
  catalog: Track[],
  from: Feeling,
  to: Feeling,
  steep: boolean,
) {
  const result: Track[] = [];
  const distance = (x: number, y: number, t: Track) => {
    const point = coordinates[feeling(t.tags[0])];
    return Math.hypot(point[0] - x, (t.energy ?? point[1]) - y);
  };
  for (let i = 0; i < Math.min(10, catalog.length); i++) {
    const a = i / 9;
    const w = steep ? (a * a) / (a * a + (1 - a) ** 2) : a;
    const [x, y] = coordinates[from].map(
      (v, j) => v + (coordinates[to][j] - v) * w,
    );
    const prior = result.at(-1);
    const score = (t: Track) =>
      distance(x, y, t) +
      (prior?.energy != null && t.energy != null
        ? Math.abs(prior.energy - t.energy) * 0.14
        : 0) +
      ((i === 0 && t.tags[0] !== from) || (i === 9 && t.tags[0] !== to)
        ? 2
        : 0);
    const next = catalog
      .filter((t) => !result.includes(t))
      .sort((a, b) => score(a) - score(b))[0];
    result.push(next);
  }
  return result;
}
export function palette(
  catalog: Track[],
  tag: string,
  styles: string[],
  surprise: number,
) {
  const pool = [...catalog].sort(
    (a, b) => Number(b.tags.includes(tag)) - Number(a.tags.includes(tag)),
  );
  const home = pool.filter((t) => t.genres.some((g) => styles.includes(g)));
  const away = pool.filter((t) => !home.includes(t));
  const mix: Track[] = [];
  for (let i = 1; i <= 10; i++) {
    const wild =
      Math.round((i * surprise) / 100) > Math.round(((i - 1) * surprise) / 100);
    const t = (wild ? away : home).shift() ?? (wild ? home : away).shift();
    if (t) mix.push(t);
  }
  return mix;
}
