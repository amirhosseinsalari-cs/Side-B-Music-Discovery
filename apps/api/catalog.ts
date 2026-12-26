import { z } from "zod";
import { plain, terms, type Track, type Profile } from "@mood/contracts";
import { createClient } from "redis";
import type { Config } from "./config";
import { bounded, deadline, Limit, Failure, type Log } from "./reliability";
import type { Store } from "../../db";

const titles = [
  "After Rain",
  "Paper Moon",
  "Still Water",
  "Slow Orbit",
  "Golden Hour",
  "Quiet Lines",
  "October Blue",
  "Night Ferry",
  "Late Bloom",
  "Warm Static",
  "Side Streets",
  "First Light",
  "Distant Shore",
  "Silver Lake",
  "Wild Mint",
  "Home Signal",
  "Outer Ring",
  "Blue Room",
  "Glass Garden",
  "Soft Focus",
  "Northbound",
  "Sunday Drive",
  "High Tide",
  "Early Hours",
  "Pale Sun",
  "Crosswind",
  "Small Hours",
  "Sunbreak",
  "Wide Awake",
  "New Leaves",
  "Last Tram",
  "Meadow",
  "Pink Sky",
  "Window Seat",
  "Switchback",
  "In Motion",
  "Overpass",
  "Copper Light",
  "Falling Stars",
  "Daylight",
];
const artists = [
  "June Meridian",
  "Violet Atlas",
  "Lake Assembly",
  "Arlo Field",
  "Dawn Letters",
  "Echo Parade",
  "Ochre Coast",
  "North Arcade",
  "Fern Radio",
  "Sol District",
];
const moods = [
  "calm",
  "nostalgic",
  "energetic",
  "sad",
  "focused",
  "happy",
  "dreamy",
  "romantic",
];
export const fixtures: Track[] = titles.map((title, i) => {
  const n = String(i + 1).padStart(2, "0");
  const energy =
    [0.25, 0.4, 0.9, 0.2, 0.45, 0.8, 0.35, 0.5][i % 8] +
    (Math.floor(i / 8) - 2) * 0.04;
  return {
    id: "fixture:" + n,
    provider: "fixture",
    providerTrackId: n,
    title,
    artist: artists[i % 10],
    coverUrl: "https://covers.invalid/" + n + ".svg",
    previewRef: i % 4 === 3 ? null : "clock:" + n,
    genres: [
      [
        "acoustic",
        "indie",
        "dance",
        "folk",
        "ambient",
        "pop",
        "electronic",
        "soul",
      ][i % 8],
    ],
    tags: [
      moods[i % 8],
      moods[(i + 1 + Math.floor(i / 8)) % 8],
      i % 3 === 0 ? "instrumental" : "melodic",
    ],
    energy: i % 11 === 10 ? null : +energy.toFixed(2),
    bpm: i % 6 === 5 ? null : Math.round(60 + energy * 100),
    year: 1980 + ((i * 7) % 45),
  };
});
const schema = z.object({
  provider: z.literal("fixture"),
  providerTrackId: z.string().regex(/^\d\d$/),
  title: plain(150),
  artist: plain(120),
  coverUrl: z.url().regex(/^https:\/\/covers\.invalid\/\d\d\.svg$/),
  previewRef: z
    .string()
    .regex(/^clock:\d\d$/)
    .catch("")
    .nullable()
    .optional(),
  genres: terms.catch([]),
  tags: terms.catch([]),
  year: z.number().int().min(1850).max(2100).nullable().catch(null),
  bpm: z.number().min(20).max(300).nullable().catch(null),
  energy: z.number().min(0).max(1).nullable().catch(null),
});
export function normalize(raw: unknown): Track | null {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return null;
  const t = parsed.data;
  return {
    ...t,
    id: t.provider + ":" + t.providerTrackId,
    previewRef:
      t.previewRef === "clock:" + t.providerTrackId ? t.previewRef : null,
  };
}
export type Query = {
  terms: string[];
  page: number;
  limit: number;
  market: string;
  filters: string;
  id?: string;
};
export function cacheKey(q: Query) {
  return (
    "fixture:v1:" +
    JSON.stringify([
      q.market,
      [
        ...new Set(
          q.terms.map((x) => x.toLowerCase().trim().replace(/\s+/g, " ")),
        ),
      ].sort(),
      q.filters,
      q.page,
      q.limit,
      q.id || "",
    ])
  );
}
export interface Cache {
  get: (k: string) => Promise<string | null>;
  set: (k: string, v: string, ttl: number) => Promise<void>;
  close?: () => Promise<void>;
}
export function memoryCache(): Cache {
  const map = new Map<string, { until: number; value: string }>();
  return {
    async get(k) {
      const hit = map.get(k);
      return hit && hit.until > Date.now() ? hit.value : null;
    },
    async set(k, value, ttl) {
      if (map.size >= 500) map.delete(map.keys().next().value!);
      map.set(k, { value, until: Date.now() + ttl * 1000 });
    },
  };
}
export async function redisCache(url: string): Promise<Cache> {
  const r = createClient({
    url,
    disableOfflineQueue: true,
    socket: { connectTimeout: 1000, reconnectStrategy: false },
  });
  r.on("error", () => {});
  await r.connect();
  return {
    get: async (k) => r.get(k),
    set: async (k, v, ttl) => {
      await r.set(k, v, { EX: ttl });
    },
    close: async () => {
      if (r.isOpen) await r.close();
    },
  };
}
export interface CatalogAdapter {
  request(q: Query, signal: AbortSignal): Promise<unknown[]>;
}
export class MockCatalog implements CatalogAdapter {
  calls = 0;
  constructor(
    public failure = "none",
    public records: unknown[] = fixtures,
  ) {}
  async request(q: Query, signal: AbortSignal) {
    this.calls++;
    if (this.failure === "catalog")
      throw new Failure(503, "Catalog unavailable.");
    if (this.failure === "429") throw new Failure(429, "Catalog busy.", 30);
    if (this.failure === "empty") return [];
    if (this.failure === "timeout-catalog")
      return new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () =>
          reject(new Failure(504, "Timed out.")),
        ),
      );
    const relevance = (row: any) =>
      q.terms.filter((k) =>
        [...(row.tags || []), ...(row.genres || []), row.title].includes(k),
      ).length;
    if (q.id) return this.records.filter((x) => (x as Track)?.id === q.id);
    return [...this.records]
      .filter(Boolean)
      .sort((a, b) => relevance(b) - relevance(a))
      .slice(q.page * q.limit, (q.page + 1) * q.limit);
  }
}
export class Gateway {
  quota: Limit;
  constructor(
    public adapter: CatalogAdapter,
    public cache: Cache,
    private c: Config,
    private log: Log,
  ) {
    this.quota = new Limit(c.PROVIDER_LIMIT_PER_MINUTE);
  }
  async read(q: Query, end = deadline()) {
    const key = cacheKey(q),
      operation = q.id ? "details" : "search";
    try {
      const hit = await this.cache.get(key);
      if (hit) {
        const cached = JSON.parse(hit);
        const data = cached
          .map(normalize)
          .filter(
            (t: Track | null) => t && (!q.id || t.id === q.id),
          ) as Track[];
        if (data.length !== cached.length) throw Error("Invalid cache entry");
        await this.log({
          service: "catalog",
          operation,
          cache: "hit",
          duration: 0,
          outcome: "hit",
          fallback: false,
        });
        return data;
      }
    } catch {
      /* Cache unavailable. Respect provider budget below. */
    }
    try {
      const data = await bounded(
        async (signal) => {
          this.quota.take("provider");
          const batch = await this.adapter.request(q, signal);
          return batch
            .map(normalize)
            .filter((v): v is Track => v !== null && (!q.id || v.id === q.id));
        },
        this.c.PROVIDER_TIMEOUT_MS,
        this.c.MAX_RETRIES,
        end,
        { service: "catalog", operation, cache: "miss" },
        this.log,
      );
      await this.cache
        .set(key, JSON.stringify(data), this.c.CATALOG_TTL_SECONDS)
        .catch(() => {});
      return data;
    } catch (e) {
      throw new Failure(
        503,
        "Catalog unavailable. Please retry.",
        e instanceof Failure ? e.retryAfter : 0,
      );
    }
  }
  async pool(p: Profile, end = deadline()) {
    const query = {
      terms: [...p.tags, ...p.genres, ...p.keywords],
      market: "demo",
      filters: JSON.stringify([p.tempo, p.vocals, p.yearBefore, p.energy]),
      page: 0,
      limit: 10,
    };
    const list: Track[] = [],
      ids = new Set<string>(),
      names = new Set<string>();
    for (let i = 0; i < 5; i++) {
      if (i === 4 && list.length >= 20) break;
      const batch = await this.read(
        i === 4
          ? { ...query, terms: p.tags.slice(0, 1) }
          : { ...query, page: i },
        end,
      );
      for (const t of batch) {
        const name = [t.title, t.artist]
          .join("|")
          .normalize("NFKC")
          .toLowerCase()
          .replace(/\s+/g, " ");
        if (!ids.has(t.id) && !names.has(name)) {
          ids.add(t.id);
          names.add(name);
          list.push(t);
        }
      }
      if (batch.length < 10 && i < 4) i = 3;
    }
    return list;
  }
}
export async function saveTracks(db: Store, tracks: Track[]) {
  if (tracks.length)
    await db.q(
      "insert into tracks select t->>'id',t->>'provider',t->>'providerTrackId',t from jsonb_array_elements($1::jsonb) t on conflict do nothing",
      [JSON.stringify(tracks)],
    );
}
