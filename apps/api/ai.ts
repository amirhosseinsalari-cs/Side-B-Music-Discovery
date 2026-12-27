import { readFileSync } from "node:fs";
import { z } from "zod";
import {
  profile,
  refinement,
  naming,
  caption,
  sentences,
  distinct,
  type Track,
  type Profile,
  type Mood,
  type Delta,
} from "@mood/contracts";
import { bounded, type Log, Failure, deadline } from "./reliability";
import type { Config } from "./config";

type Task = "mood" | "rank" | "refine" | "name" | "mix" | "card";
export type Request = {
  task: Task;
  system: string;
  user: string;
  maxTokens: number;
};
export interface Model {
  complete(request: Request, signal: AbortSignal): Promise<string>;
}
const prompt = (name: string) =>
  readFileSync(
    new URL("../../prompts/" + name + ".v1.txt", import.meta.url),
    "utf8",
  );
const base = prompt("base");
const instructions = new Map(
  ["mood", "rank", "refine", "name", "mix", "card"].map((k) => [
    k,
    base + "\n" + prompt(k),
  ]),
);
const dictionary: Record<string, RegExp> = {
  calm: /calm|rain|quiet|gentle|relax|peace|tranquil|lluvia|آرام|آروم|باران|بارون|ملایم|静か|🌧|😌|🌿|☔/iu,
  nostalgic:
    /nostal|memory|memories|throwback|دلتنگ|دل تنگ|خاطره|خاطرات|نوستالژی|غربت|📻|🍂/iu,
  energetic:
    /energy|energetic|workout|dance|party|run|upbeat|excited|سریع|پر ?انرژی|هیجان|ورزش|رقص|🔥|⚡|🏃/iu,
  sad: /sad|blue|cry|lonely|heartbreak|triste|غم|ناراحت|تنها|دلگیر|دل گرفته|😢|😭|💔/iu,
  focused: /focus|study|coding|work\b|concentr|تمرکز|متمرکز|مطالعه|درس|📚|💻/iu,
  happy: /happy|joy|sunny|bright|cheer|feliz|شاد|خوشحال|امیدوار|😊|☀|🎉/iu,
  dreamy: /dream|sleep|night|stars|خواب|ر[وؤ]یا|شبانه|🌙|✨/iu,
  romantic: /love|romantic|date night|عشق|عاشق|رمانتیک|❤️|💕/iu,
};
const cues: Record<string, RegExp> = {
  "more upbeat":
    /upbeat|more energy|brighter|livelier|پر ?انرژی|انرژی بیشتر|شاد ?تر/i,
  "less vocals":
    /less vocals?|fewer vocals?|(?:آواز|کلام|وکال|خواننده) کم ?تر|کم ?کلام/i,
  "older songs": /older|before 2000|retro|قدیمی|قبل از (?:۲۰۰۰|2000)/i,
  slower: /slow|calmer|softer|آهسته|آر[او]م ?تر|کند ?تر|ملایم ?تر/i,
  faster: /faster|quicker|سریع ?تر|تند ?تر/i,
  instrumental: /instrumental|بی ?کلام|بدون (?:کلام|آواز|خواننده)/i,
  new: /\bnew\b|جدید|تازه|ناآشنا/i,
  familiar: /familiar|(?:^|[^\p{L}])آشنا/iu,
};
// Match common Persian keyboard variants without rewriting private history.
const normalizeCues = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064b-\u0652\u0640]/g, "")
    .replace(/[\s\u200c]+/g, " ");
const matches = (map: Record<string, RegExp>, s: string) =>
  Object.keys(map).filter((k) => map[k].test(s));
export function minimize(m: Mood) {
  const text = normalizeCues([m.text, ...m.emoji].join(" "));
  return {
    tags: [...new Set([...m.tags, ...matches(dictionary, text)])].slice(0, 8),
    keywords: [
      /rain|باران|بارون|🌧|☔/iu.test(text) ? "rainy day" : "",
      /sunday/i.test(text) ? "sunday" : "",
    ].filter(Boolean),
  };
}
export function rules(input: ReturnType<typeof minimize>): Profile {
  const tags = input.tags.length ? input.tags : ["dreamy"];
  const energy = tags.includes("energetic")
    ? tags.includes("calm")
      ? 0.55
      : 0.9
    : tags.includes("calm")
      ? 0.3
      : tags.includes("happy")
        ? 0.8
        : tags.includes("sad")
          ? 0.25
          : 0.45;
  return profile.parse({
    ...input,
    tags,
    energy,
    tempo: energy > 0.7 ? "fast" : energy < 0.4 ? "slow" : "medium",
    genres:
      energy > 0.7
        ? ["dance", "pop"]
        : tags.includes("focused")
          ? ["ambient"]
          : ["acoustic", "indie"],
  });
}
export function changes(keys: string[]): z.infer<typeof refinement> {
  const d: Delta = {};
  if (keys.includes("more upbeat")) d.energyDelta = 0.2;
  if (keys.includes("less vocals")) d.vocals = "reduced";
  if (keys.includes("older songs")) d.yearBefore = 2000;
  if (keys.includes("slower")) d.tempo = "slow";
  if (keys.includes("faster")) d.tempo = "fast";
  if (keys.includes("instrumental")) d.vocals = "instrumental";
  if (keys.includes("new")) d.familiarity = "new";
  if (keys.includes("familiar")) d.familiarity = "familiar";
  return Object.keys(d).length &&
    !(keys.includes("slower") && keys.includes("faster")) &&
    !(keys.includes("new") && keys.includes("familiar"))
    ? { kind: "change", delta: d }
    : {
        kind: "clarify",
        message: "Do you want more energy, fewer vocals or older songs?",
      };
}
export function merge(p: Profile, d: Delta) {
  const energy = d.energy ?? +(p.energy + (d.energyDelta ?? 0)).toFixed(3);
  return profile.parse({
    ...p,
    ...d,
    energy: Math.max(0, Math.min(1, energy)),
  });
}
const features = (t: Track) => ({
  tags: t.tags,
  genres: t.genres,
  energy: t.energy,
  bpm: t.bpm,
  year: t.year,
});
type Features = ReturnType<typeof features>;
export function fit(t: Features, p: Profile) {
  const component: number[][] = [];
  if (t.tags.length && p.tags.length)
    component.push([
      0.7,
      p.tags.filter((k) => t.tags.includes(k)).length / p.tags.length,
    ]);
  if (t.energy !== null)
    component.push([0.3, 1 - Math.abs(p.energy - t.energy)]);
  else if (t.tags.includes(p.energy > 0.65 ? "energetic" : "calm"))
    component.push([0.3, 1]);
  let result = component.length
    ? component.reduce((n, [w, v]) => n + w * v, 0) /
      component.reduce((n, [w]) => n + w, 0)
    : 0.3;
  const tempo = t.bpm
    ? t.bpm < 90
      ? "slow"
      : t.bpm > 125
        ? "fast"
        : "medium"
    : t.tags.includes("energetic")
      ? "fast"
      : t.tags.includes("calm")
        ? "slow"
        : "medium";
  if (p.tempo !== "any") result += p.tempo === tempo ? 0.12 : -0.05;
  if (p.vocals !== "any" && t.tags.includes("instrumental")) result += 0.32;
  if (p.yearBefore && t.year && t.year < p.yearBefore) result += 0.35;
  return Math.min(1, Math.max(0, result));
}
function explain(t: Features, p: Profile) {
  const match = t.tags.filter((k) => p.tags.includes(k));
  if (match.length)
    return "Its " + match.join(" and ") + " tags match your mood.";
  if (t.tags.length)
    return "A " + t.tags.slice(0, 2).join(", ") + " pick from the catalog.";
  return "Found through this mood’s catalog search.";
}
export class MockModel implements Model {
  calls: Request[] = [];
  constructor(public failure = "none") {}
  async complete(r: Request, signal: AbortSignal) {
    this.calls.push(r);
    if (this.calls.length > 100) this.calls.shift();
    if (this.failure === "timeout")
      return new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () =>
          reject(new Failure(504, "Timeout")),
        ),
      );
    if (this.failure === "outage") throw new Failure(503, "Unavailable");
    if (this.failure === "malformed") return "{";
    if (this.failure === "429-model") throw new Failure(429, "Busy", 30);
    const data = JSON.parse(r.user).data;
    if (r.task === "mood") return JSON.stringify(rules(data));
    if (r.task === "refine") return JSON.stringify(changes(data.cues));
    if (r.task === "rank") {
      if (this.failure === "foreign")
        return '{"items":[{"id":"c999","score":1,"reason":"Fake"}]}';
      const items = data.candidates.map(
        (t: Features & { id: string; preference: number }) => ({
          id: t.id,
          score: fit(t, data.profile),
          preference: t.preference,
          reason: explain(t, data.profile),
        }),
      );
      return JSON.stringify({
        items: items
          .sort(
            (
              a: { score: number; preference: number },
              b: { score: number; preference: number },
            ) => b.score + b.preference - a.score - a.preference,
          )
          .slice(0, 10),
      });
    }
    if (r.task === "card")
      return JSON.stringify({
        caption:
          "A little " +
          (data.tracks[0]?.tags[0] || "quiet") +
          " moment to share.",
      });
    const theme = data.tags[0] || "dreamy";
    return JSON.stringify({
      title:
        theme[0].toUpperCase() +
        theme.slice(1) +
        (r.task === "mix" ? " " + data.period : " Frequencies"),
      summary:
        "A " +
        theme +
        " selection with a touch of " +
        (data.tracks[0]?.genres[0] || "variety") +
        ".",
    });
  }
}
export class AI {
  constructor(
    public model: Model,
    private c: Config,
    private log: Log,
  ) {}
  private async request<T>(
    task: Task,
    data: unknown,
    schema: z.ZodType<T>,
    fallback: () => T,
    end: number,
  ) {
    const req = {
      task,
      system: instructions.get(task)!,
      user: JSON.stringify({ data })
        .replaceAll("<", "\\u003c")
        .replaceAll(">", "\\u003e"),
      maxTokens: Math.min(this.c.LLM_MAX_TOKENS, task === "rank" ? 1400 : 300),
    };
    try {
      const value = await bounded(
        async (signal) => {
          const raw = await this.model.complete(req, signal);
          if (raw.length > req.maxTokens * 12)
            throw new Failure(502, "Oversized output");
          return schema.parse(JSON.parse(raw));
        },
        this.c.LLM_TIMEOUT_MS,
        this.c.MAX_RETRIES,
        end,
        { service: "model", operation: task, version: "v1" },
        this.log,
      );
      return { value, source: "AI · mock", fallback: false };
    } catch {
      return { value: fallback(), source: "Template", fallback: true };
    }
  }
  async interpret(m: Mood, end = deadline()) {
    const input = minimize(m);
    const result = await this.request(
      "mood",
      input,
      profile,
      () => rules(input),
      end,
    );
    return { ...result, source: result.fallback ? "Rules" : result.source };
  }
  refine(current: Profile, text: string, end = deadline()) {
    const keys = matches(cues, normalizeCues(text));
    return this.request(
      "refine",
      { current, cues: keys },
      refinement,
      () => changes(keys),
      end,
    );
  }
  async rank(p: Profile, pool: Track[], signals: number[], end = deadline()) {
    const candidates = pool.map((t, i) => ({
      ...features(t),
      id: "c" + (i + 1),
      preference: signals[i] ?? 0,
    }));
    const schema = z.object({
      items: z
        .array(
          z.object({
            id: z.string().refine((id) => candidates.some((t) => t.id === id)),
            score: z.number().min(0).max(1),
            reason: sentences.catch(""),
          }),
        )
        .length(Math.min(10, pool.length))
        .refine((items) => distinct(items.map((t) => t.id))),
    });
    const result = await this.request(
      "rank",
      { profile: p, candidates },
      schema,
      () => ({ items: [] }),
      end,
    );
    const byId = new Map(result.value.items.map((t) => [t.id, t]));
    let fallback = result.fallback;
    const rows = pool
      .map((t, i) => {
        const row = byId.get(candidates[i].id);
        const valid = row?.reason && row.reason === explain(t, p);
        if (row && !valid) fallback = true;
        return {
          ...t,
          score: (row?.score ?? fit(t, p)) + (signals[i] || 0),
          source: valid ? result.source : "Template",
          reason: valid ? row.reason : explain(t, p),
          ranked: !!row,
        };
      })
      .filter((t) => result.fallback || t.ranked)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, 10);
    if (rows.some((t) => !t.ranked)) fallback = true;
    return {
      items: rows.map(({ ranked: _ranked, ...rest }) => rest),
      fallback,
    };
  }
  name(tags: string[], tracks: Track[], period?: string, end = deadline()) {
    return this.request(
      period ? "mix" : "name",
      { tags, tracks: tracks.slice(0, 10).map(features), period },
      naming,
      () => ({
        title: (tags[0] || "Daily") + " mix",
        summary: "A selection for " + (tags[0] || "today") + ".",
      }),
      end,
    );
  }
  card(tracks: Track[]) {
    return this.request(
      "card",
      { tracks: tracks.map(features) },
      caption,
      () => ({ caption: "A few tracks for this moment." }),
      deadline(),
    );
  }
}
