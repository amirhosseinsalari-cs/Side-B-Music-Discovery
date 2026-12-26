import { randomUUID } from "node:crypto";
import {
  type Mood,
  type Track,
  type Profile,
  type Result,
  type Mix,
  type Delta,
  choices,
} from "@mood/contracts";
import type { Store } from "../../db";
import { AI, merge, rules } from "./ai";
import { Gateway, saveTracks } from "./catalog";
import { deadline, requireThat } from "./reliability";

export function dayParts(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hourCycle: "h23",
      hour: "2-digit",
    })
      .formatToParts(now)
      .map((v) => [v.type, v.value]),
  );
  const hour = +parts.hour;
  return {
    day: [parts.year, parts.month, parts.day].join("-"),
    period:
      hour < 6
        ? "Night"
        : hour < 12
          ? "Morning"
          : hour < 18
            ? "Afternoon"
            : "Evening",
    starter:
      hour < 6
        ? "dreamy"
        : hour < 12
          ? "energetic"
          : hour < 18
            ? "focused"
            : "calm",
  };
}
type Vote = { data?: Track; mixTags?: string[]; vote: number };
export function influence(t: Track, votes: Vote[]) {
  let sum = 0;
  for (const { data, mixTags, vote } of votes) {
    const shared = t.tags.some((tag) =>
      (data?.tags || mixTags || []).includes(tag),
    );
    sum +=
      vote *
      (data?.id === t.id
        ? 0.65
        : data?.artist === t.artist
          ? 0.18
          : shared
            ? data
              ? 0.07
              : 0.03
            : 0);
  }
  return Math.max(-0.8, Math.min(0.8, sum));
}
export class Discovery {
  private flights = new Map<string, Promise<Mix>>();
  constructor(
    public db: Store,
    public gateway: Gateway,
    public ai: AI,
    private zone: string,
  ) {}
  async recommend(owner: string, p: Profile, end = deadline()) {
    const pool = await this.gateway.pool(p, end);
    const familiar = new Set(
      (
        await this.db.q(
          "select track from favorites where owner=$1 union select track from activities where owner=$1 and kind='preview'",
          [owner],
        )
      ).map((r) => r.track),
    );
    const votes = (await this.db.q(
      `select f.vote,t.data,m.result->'profile'->'tags' as "mixTags" from feedback f left join tracks t on t.id=f.track left join mixes m on m.id=f.mix where f.owner=$1`,
      [owner],
    )) as Vote[];
    const eligible = pool.filter(
      (t) => p.familiarity !== "new" || !familiar.has(t.id),
    );
    const signals = eligible.map(
      (t) =>
        influence(t, votes) +
        (p.familiarity === "familiar" && familiar.has(t.id) ? 0.85 : 0),
    );
    const ranked = eligible.length
      ? await this.ai.rank(p, eligible, signals, end)
      : { items: [], fallback: false };
    await saveTracks(this.db, eligible);
    return {
      ...ranked,
      notice:
        eligible.length < 10
          ? p.familiarity === "new"
            ? "Fewer new tracks remain after excluding saves and previews."
            : "Only a few catalog matches. Try different tags."
          : "",
    };
  }
  async start(owner: string, m: Mood, key: string): Promise<Result> {
    const lookup = async () =>
      (
        await this.db.q(
          "select result from discoveries join moods using(id) where owner=$1 and request_key=$2",
          [owner, key],
        )
      )[0]?.result;
    const prior = await lookup();
    if (prior) return prior;
    const end = deadline(),
      interpret = await this.ai.interpret(m, end);
    const ranked = await this.recommend(owner, interpret.value, end);
    const result = {
      id: randomUUID(),
      revision: 0,
      profile: interpret.value,
      source: interpret.source,
      ...ranked,
      fallback: interpret.fallback || ranked.fallback,
    };
    const inserted = await this.db.tx(async (q) => {
      const [row] = await q(
        "insert into moods(id,owner,request_key,input,original) values($1,$2,$3,$4,$5) on conflict(owner,request_key) do nothing returning id",
        [
          result.id,
          owner,
          key,
          JSON.stringify(m),
          JSON.stringify(result.profile),
        ],
      );
      if (!row) return false;
      await q("insert into discoveries(id,result) values($1,$2)", [
        result.id,
        JSON.stringify(result),
      ]);
      return true;
    });
    return inserted ? result : await lookup();
  }
  async refine(
    owner: string,
    id: string,
    revision: number,
    control?: Delta,
    message?: string,
  ): Promise<Result> {
    const [row] = await this.db.q(
      "select * from moods join discoveries using(id) where id=$1 and owner=$2",
      [id, owner],
    );
    requireThat(row);
    requireThat(
      row.revision === revision,
      409,
      "The list has changed. Open it again from history.",
    );
    const current: Result = row.result,
      end = deadline();
    const turn = message
      ? await this.ai.refine(current.profile, message, end)
      : null;
    if (turn?.value.kind === "clarify")
      return {
        ...current,
        clarify: turn.value.message,
        fallback: current.fallback || turn.fallback,
      };
    const d = turn?.value.delta || control;
    const next = d ? merge(current.profile, d) : row.original;
    const ranked = await this.recommend(owner, next, end);
    const same =
      ranked.items.map((t) => t.id).join() ===
      current.items.map((t) => t.id).join();
    const changes =
      (d
        ? Object.entries(d)
            .map(
              ([key, v]) =>
                (key === "yearBefore"
                  ? "Before"
                  : key === "energyDelta"
                    ? "Energy change"
                    : key) +
                " " +
                v,
            )
            .join(", ")
        : "Original mood restored") +
      (same ? " · Same matches" : " · Updated matches");
    const result = {
      id,
      revision: revision + 1,
      profile: next,
      source: turn?.source || (d ? "Controls" : "Original"),
      changes,
      ...ranked,
      fallback: ranked.fallback || !!turn?.fallback,
    };
    const updated = await this.db.q(
      "update discoveries set result=$1,revision=revision+1,turns=$2 where id=$3 and revision=$4 returning id",
      [
        JSON.stringify(result),
        JSON.stringify(d ? [...row.turns, d].slice(-6) : []),
        id,
        revision,
      ],
    );
    requireThat(updated.length, 409, "Stale revision. Reopen from history.");
    return result;
  }
  async today(owner: string, now = new Date()) {
    const { day, period, starter } = dayParts(now, this.zone),
      key = owner + day;
    if (!this.flights.has(key))
      this.flights.set(
        key,
        this.generate(owner, day, period, starter).finally(() =>
          this.flights.delete(key),
        ),
      );
    return this.flights.get(key)!;
  }
  private async generate(
    owner: string,
    day: string,
    period: string,
    starter: string,
  ): Promise<Mix> {
    const lookup = async () =>
      (
        await this.db.q("select result from mixes where owner=$1 and day=$2", [
          owner,
          day,
        ])
      )[0]?.result;
    const existing = await lookup();
    if (existing) return existing;
    const end = deadline();
    const moods = await this.db.q(
      "select original from moods where owner=$1 order by created desc limit 4",
      [owner],
    );
    const saves = await this.db.q(
      "select data from favorites join tracks on tracks.id=favorites.track where owner=$1 order by created desc limit 6",
      [owner],
    );
    const known = [
      ...moods.flatMap((r) => r.original.tags),
      ...saves.flatMap((r) => r.data.tags),
    ].filter((t) => choices.includes(t));
    const tags = [...new Set([...known.slice(0, 6), starter])];
    const profile = rules({ tags, keywords: [] });
    const ranked = await this.recommend(owner, profile, end);
    const copy = await this.ai.name(tags, ranked.items, period, end);
    const result = {
      id: randomUUID(),
      day,
      profile,
      source: "Daily rules",
      revision: 0,
      ...ranked,
      ...copy.value,
      copySource: copy.source,
      fallback: ranked.fallback || copy.fallback,
    };
    if (!result.items.length) return result;
    await this.db.q(
      "insert into mixes(id,owner,day,result) values($1,$2,$3,$4) on conflict(owner,day) do nothing",
      [result.id, owner, day, JSON.stringify(result)],
    );
    return lookup();
  }
}
