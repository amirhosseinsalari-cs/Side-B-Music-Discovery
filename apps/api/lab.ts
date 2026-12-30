import type { Router } from "express";
import { z } from "zod";
import { plain, choices, trackId, distinct, message } from "@mood/contracts";
import type { Store } from "../../db";
import { minimize } from "./ai";
import { shareToken } from "./collections";
import { id, token, confirm, type Query } from "./domain";
import { requireThat } from "./reliability";
import { pair, songExists, blocked, day } from "./social-common";

const selection = z.array(trackId).min(1).max(10).refine(distinct);
async function publish(q: Query, me: string, tracks: string[]) {
  const [card] = await q(
    "insert into cards(owner,token,caption,provenance,shared) values($1,$2,'Finish My Side B','Template','{}') returning id,token",
    [me, shareToken()],
  );
  for (const [index, song] of tracks.entries()) {
    await songExists(q, song);
    await q("insert into card_tracks values($1,$2,$3)", [card.id, song, index]);
  }
  await q("insert into open_cards values($1)", [card.id]);
  return card;
}
export function lab(api: Router, db: Store, env: string) {
  const q = db.q;
  api.get("/social/lab", async (req, res) => {
    const me = req.session.uid!;
    const catalog = (await q("select data from tracks order by id")).map(
      (r) => r.data,
    );
    const [clock] = await q("select " + day + "::text today");
    const records = await q(
      `select id,start_mood as "start",end_mood as "end", opens::text,
 case when opens is null or opens<=${day} then tracks else '[]'::jsonb end tracks,
 case when opens is null or opens<=${day} then note end note from pressings where owner=$1 order by created desc`,
      [me],
    );
    const sessions = await q(
      `select m.id,m.created,d.result->'profile'->'tags' as tags,
 jsonb_path_query_array(d.result,'$.items[*].id') as tracks
 from moods m join discoveries d using(id) where m.owner=$1 order by m.created desc limit 100`,
      [me],
    );
    const cards = await q(
      `select c.id,c.token,exists(select 1 from open_cards where card=c.id) as open,
 (select jsonb_agg(track order by position) from card_tracks where card=c.id) tracks,
 coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'track',s.track)) from card_suggestions s where s.card=c.id and s.author not in ${blocked}),'[]') suggestions
 from cards c where c.owner=$1 order by c.id`,
      [me],
    );
    res.json({ catalog, records, sessions, cards, today: clock.today });
  });
  api.post("/social/lab/compare", async (req, res) => {
    const { phrases } = z
      .strictObject({ phrases: z.array(message).length(2) })
      .parse(req.body);
    res.json(
      phrases.map((text) => minimize({ text, emoji: [], tags: [] }).tags),
    );
  });
  api.put("/social/lab/vote", async (req, res) => {
    const { track, vote } = z
      .strictObject({
        track: trackId,
        vote: z.union([z.literal(1), z.literal(-1)]),
      })
      .parse(req.body);
    await songExists(q, track);
    await q(
      "insert into feedback(owner,track,vote) values($1,$2,$3) on conflict(owner,track) do update set vote=excluded.vote",
      [req.session.uid, track, vote],
    );
    res.json({ ok: true });
  });
  api.post("/social/lab/records", async (req, res) => {
    const v = z
      .strictObject({
        tracks: selection,
        start: z.enum(choices),
        end: z.enum(choices),
        note: plain(240, 0).default(""),
        opens: z.iso.date().nullable().default(null),
      })
      .parse(req.body);
    requireThat(!v.note || v.opens, 422);
    const record = await db.tx(async (t) => {
      for (const track of v.tracks) await songExists(t, track);
      const [record] = await t(
        `insert into pressings(owner,tracks,start_mood,end_mood,note,opens)
 select $1,$2,$3,$4,$5,$6::date where $6::date is null or $6::date > ${day} returning id`,
        [
          req.session.uid,
          JSON.stringify(v.tracks),
          v.start,
          v.end,
          v.note,
          v.opens,
        ],
      );
      requireThat(record, 422);
      return record;
    });
    res.status(201).json(record);
  });
  api.delete("/social/lab/records/:id", async (req, res) => {
    requireThat(
      (
        await q("delete from pressings where owner=$1 and id=$2 returning id", [
          req.session.uid,
          id.parse(req.params.id),
        ])
      ).length,
    );
    res.json({ ok: true });
  });
  api.get("/social/lab/records/:id/preview", async (req, res) => {
    requireThat(env === "demo" || env === "test", 403);
    const [r] = await q(
      "select tracks,note from pressings where owner=$1 and id=$2 and opens is not null",
      [req.session.uid, id.parse(req.params.id)],
    );
    requireThat(r);
    res.json(r);
  });
  api.post("/social/lab/finale", async (req, res) => {
    const { tracks } = z
      .strictObject({
        tracks: z.array(trackId).length(4).refine(distinct),
        confirm: z.literal(true),
      })
      .parse(req.body);
    res
      .status(201)
      .json(await db.tx((t) => publish(t, req.session.uid!, tracks)));
  });
  api.put("/social/lab/cards/:id", async (req, res) => {
    const { open } = z.strictObject({ open: z.boolean() }).parse(req.body);
    const key = id.parse(req.params.id);
    await db.tx(async (t) => {
      requireThat(
        (
          await t(
            "select id from cards where id=$1 and owner=$2 and (select count(*) from card_tracks where card=$1)=4 for update",
            [key, req.session.uid],
          )
        ).length,
      );
      if (open)
        await t("insert into open_cards values($1) on conflict do nothing", [
          key,
        ]);
      else await t("delete from open_cards where card=$1", [key]);
    });
    res.json({ ok: true });
  });
  api.get("/social/lab/invite/:token", async (req, res) => {
    const [invite] = await q(
      `select c.owner=$1 as own, (select track from card_suggestions where card=c.id and author=$1) mine from cards c join open_cards o on c.id=o.card where c.token=$2 and c.owner not in ${blocked}`,
      [req.session.uid, token.parse(req.params.token)],
    );
    res.json(invite ?? { closed: true });
  });
  api.put("/social/lab/invite/:token", async (req, res) => {
    const me = req.session.uid!,
      key = token.parse(req.params.token);
    const { track } = z.strictObject({ track: trackId }).parse(req.body);
    await db.tx(async (t) => {
      const [c] = await t(
        "select c.id,c.owner from cards c join open_cards o on c.id=o.card where c.token=$1 for update of c",
        [key],
      );
      requireThat(c);
      await pair(t, me, c.owner, false);
      await songExists(t, track);
      requireThat(
        !(
          await t("select 1 from card_tracks where card=$1 and track=$2", [
            c.id,
            track,
          ])
        ).length,
        422,
      );
      await t(
        "insert into card_suggestions(card,author,track) values($1,$2,$3) on conflict(card,author) do update set track=excluded.track",
        [c.id, me, track],
      );
    });
    res.json({ ok: true });
  });
  api.delete("/social/lab/suggestions/:id", async (req, res) => {
    requireThat(
      (
        await q(
          "delete from card_suggestions s using cards c where s.card=c.id and c.owner=$1 and s.id=$2 returning s.id",
          [req.session.uid, id.parse(req.params.id)],
        )
      ).length,
    );
    res.json({ ok: true });
  });
  api.post("/social/lab/suggestions/:id", async (req, res) => {
    confirm.parse(req.body);
    const result = await db.tx(async (t) => {
      const [s] = await t(
        `select s.track,c.id from card_suggestions s join cards c on c.id=s.card where c.owner=$1 and s.id=$2 and s.author not in ${blocked} for update of c,s`,
        [req.session.uid, id.parse(req.params.id)],
      );
      requireThat(s);
      await t("insert into card_tracks values($1,$2,4)", [s.id, s.track]);
      await t("delete from open_cards where card=$1", [s.id]);
      const [card] = await t(
        "update cards set token=$1,shared='{}',caption='Side B · Five tracks',provenance='Template' where id=$2 returning token",
        [shareToken(), s.id],
      );
      return card;
    });
    res.json(result);
  });
}
