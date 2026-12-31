import { type Router } from "express";
import { z } from "zod";
import { choices, plain, trackId, distinct } from "@mood/contracts";
import { id, token, type Query } from "./domain";
import { blocked, songExists, pair } from "./social-common";
import { requireThat } from "./reliability";
import { shareToken } from "./collections";
import type { Store } from "../../db";
const secretBlock = `(select peer from secret_blocks where owner=$1 union select owner from secret_blocks where peer=$1 union select peer from social_blocks where owner=$1 union select owner from social_blocks where peer=$1)`;
const eligible = `author not in ${secretBlock} and (reply is null or reply not in ${secretBlock}) and exists(select 1 from social_profiles where owner=author and listed) and (reply is null or exists(select 1 from social_profiles where owner=reply and listed))`;
async function member(q: Query, me: string) {
  requireThat(
    (await q("select 1 from social_profiles where owner=$1 and listed", [me]))
      .length,
    403,
    "Join Connect to interact.",
  );
}
const accessible = `c.host not in ${blocked} and exists(select 1 from social_profiles where owner=c.host and listed)`;
async function inside(t: Query, me: string, key: string) {
  await member(t, me);
  const [room] = await t(
    `select c.* from circles c join circle_members m on m.circle=c.id where m.person=$1 and c.id=$2 and ${accessible} for update of c`,
    [me, key],
  );
  requireThat(room);
  return room;
}
export function community(api: Router, db: Store) {
  api.get("/social/clubs", async (req, res) => {
    const me = req.session.uid!;
    await member(db.q, me);
    const circles = await db.q(
      `select c.id,c.title,c.mode,c.closed,c.host=$1 as host,case when c.host=$1 or (c.mode='relay' and exists(select 1 from circle_entries where circle=c.id and person=$1)) then invite end as invite,
 (select count(*)::int from circle_members where circle=c.id) joined,
 coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'mine',e.person=$1,'track',e.track,'note',e.note,
 'replies',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'mine',r.person=$1) order by r.created)
 from circle_replies r join social_profiles rp on rp.owner=r.person and rp.listed where r.entry=e.id and r.person not in ${blocked}),'[]'),
 'alias',case when e.credit and (c.mode<>'battle' or c.closed) then p.alias end,
 'votes',case when c.mode<>'battle' or c.closed then (select count(*) from circle_votes where entry=e.id) end,
 'voted',exists(select 1 from circle_votes where entry=e.id and person=$1))
 order by case when c.mode='battle' then e.id end,e.created)
 from circle_entries e join social_profiles p on p.owner=e.person and p.listed where e.circle=c.id and e.person not in ${blocked}),'[]') entries
 from circles c join circle_members m on m.circle=c.id where m.person=$1 and ${accessible} order by c.created desc`,
      [me],
    );
    const secrets = await db.q(
      `select id,mood,author=$1 as mine,track,thanks,
 case when author=$1 then reveal_a else reveal_b end agreed,
 case when reveal_a and reveal_b then (select alias from social_profiles where owner=case when author=$1 then reply else author end) end alias
 from secrets where (reply is null or author=$1 or reply=$1) and ${eligible} order by created desc limit 100`,
      [me],
    );
    res.json({ circles, secrets });
  });
  api.post("/social/clubs", async (req, res) => {
    const me = req.session.uid!;
    const { title, mode } = z
      .strictObject({
        title: plain(60),
        mode: z.enum(["room", "relay", "battle"]),
      })
      .parse(req.body);
    const r = await db.tx(async (t) => {
      await member(t, me);
      const [r] = await t(
        "insert into circles(host,title,mode,invite) values($1,$2,$3,$4) returning id,invite",
        [me, title, mode, shareToken()],
      );
      await t("insert into circle_members values($1,$2)", [r.id, me]);
      return r;
    });
    res.status(201).json(r);
  });
  api.post("/social/clubs/join", async (req, res) => {
    const me = req.session.uid!;
    const { invite } = z.strictObject({ invite: token }).parse(req.body);
    const joined = await db.tx(async (t) => {
      await member(t, me);
      const [r] = await t(
        `select c.id from circles c where c.invite=$2 and not c.closed and ${accessible} and not exists(select 1 from circle_members where circle=c.id and person in ${blocked}) for update`,
        [me, invite],
      );
      requireThat(r);
      await t(
        "insert into circle_members values($1,$2) on conflict do nothing",
        [r.id, me],
      );
      return r.id;
    });
    res.json({ id: joined });
  });
  const ops = z.discriminatedUnion("action", [
    z.strictObject({
      action: z.literal("add"),
      track: trackId,
      note: plain(180, 0).default(""),
      credit: z.boolean().default(false),
    }),
    z.strictObject({ action: z.literal("vote"), entry: id }),
    z.strictObject({ action: z.literal("reply"), entry: id, body: plain(180) }),
    z.strictObject({ action: z.literal("erase"), reply: id }),
    z.strictObject({ action: z.literal("remove"), entry: id }),
    z.strictObject({ action: z.literal("close") }),
    z.strictObject({ action: z.literal("rotate") }),
    z.strictObject({ action: z.literal("leave") }),
  ]);
  api.put("/social/clubs/:id", async (req, res) => {
    const me = req.session.uid!,
      key = id.parse(req.params.id),
      v = ops.parse(req.body);
    await db.tx(async (t) => {
      if (v.action === "leave") {
        if (
          !(
            await t(
              "delete from circles where id=$1 and host=$2 returning id",
              [key, me],
            )
          ).length
        )
          await t("delete from circle_members where circle=$1 and person=$2", [
            key,
            me,
          ]);
        return;
      }
      const r = await inside(t, me, key),
        host = r.host === me;
      if (v.action === "erase") {
        requireThat(
          (
            await t(
              "delete from circle_replies where circle=$1 and id=$2 and (person=$3 or $4) returning id",
              [key, v.reply, me, host],
            )
          ).length,
        );
        return;
      }
      if (v.action === "remove") {
        requireThat(
          (
            await t(
              "delete from circle_entries where circle=$1 and id=$2 and (person=$3 or $4) returning id",
              [key, v.entry, me, host],
            )
          ).length,
        );
        return;
      }
      requireThat(!r.closed, 409);
      const rows = await t(
        "select id,person from circle_entries where circle=$1",
        [key],
      );
      if (v.action === "rotate" || v.action === "close") {
        requireThat(host, 403);
        if (v.action === "rotate")
          await t("update circles set invite=$2 where id=$1", [
            key,
            shareToken(),
          ]);
        else {
          requireThat(r.mode !== "battle" || rows.length === 2, 409);
          await t("update circles set closed=true where id=$1", [key]);
        }
        return;
      }
      if (v.action === "reply") {
        const entry = rows.find((e) => e.id === v.entry);
        requireThat(r.mode === "room" && entry, 403);
        if (entry.person !== me) await pair(t, me, entry.person);
        await t(
          "insert into circle_replies(circle,person,entry,body) values($1,$2,$3,$4)",
          [key, me, v.entry, v.body],
        );
        return;
      }
      if (v.action === "vote") {
        const entry = rows.find((e) => e.id === v.entry);
        requireThat(entry);
        requireThat(
          r.mode === "room" ||
            (r.mode === "battle" &&
              rows.length === 2 &&
              !rows.some((e) => e.person === me)),
          403,
        );
        requireThat(entry.person !== me, 403);
        await pair(t, me, entry.person);
        await t(
          "insert into circle_votes(circle,person,entry) values($1,$2,$3) on conflict(circle,person) do update set entry=excluded.entry",
          [key, me, v.entry],
        );
        return;
      }
      if (r.mode !== "room") {
        requireThat(
          !rows.some((e) => e.person === me) &&
            rows.length < (r.mode === "relay" ? 10 : 2),
          409,
        );
        requireThat(!v.note, 422);
      }
      await songExists(t, v.track);
      requireThat(
        (
          await t(
            "insert into circle_entries(circle,person,track,note,credit) values($1,$2,$3,$4,$5) on conflict do nothing returning id",
            [key, me, v.track, v.note, v.credit],
          )
        ).length,
        409,
      );
      if (r.mode === "relay" && rows.length === 9)
        await t("update circles set closed=true where id=$1", [key]);
    });
    res.json({ ok: true });
  });
  api.post("/social/secrets", async (req, res) => {
    const { mood } = z.strictObject({ mood: z.enum(choices) }).parse(req.body);
    await member(db.q, req.session.uid!);
    const [row] = await db.q(
      "insert into secrets(author,mood) values($1,$2) returning id",
      [req.session.uid, mood],
    );
    res.status(201).json(row);
  });
  api.put("/social/secrets/:id", async (req, res) => {
    const key = id.parse(req.params.id),
      me = req.session.uid!;
    const v = z
      .discriminatedUnion("action", [
        z.strictObject({ action: z.literal("answer"), track: trackId }),
        z.strictObject({
          action: z.enum(["thanks", "reveal", "remove", "block", "report"]),
        }),
      ])
      .parse(req.body);
    await db.tx(async (t) => {
      await member(t, me);
      const [s] = await t(
        `select * from secrets where id=$2 and (reply is null or author=$1 or reply=$1) and ${eligible} for update`,
        [me, key],
      );
      requireThat(s);
      const owner = s.author === me;
      const peer = owner ? s.reply : s.author;
      if (v.action === "remove") {
        requireThat(owner || me === s.reply, 403);
        await t("delete from secrets where id=$1", [key]);
        return;
      }
      requireThat(peer, 403);
      if (v.action === "answer") {
        requireThat(!s.reply, 409);
        await songExists(t, v.track);
        await t("update secrets set reply=$2,track=$3 where id=$1", [
          key,
          me,
          v.track,
        ]);
      } else if (v.action === "block")
        await t(
          "insert into secret_blocks values($1,$2) on conflict do nothing",
          [me, peer],
        );
      else if (v.action === "report")
        await t(
          "insert into social_reports(reporter,peer,reason) values($1,$2,'Secret Soundtrack') on conflict do nothing",
          [me, peer],
        );
      else if (v.action === "thanks") {
        requireThat(owner, 403);
        await t("update secrets set thanks=true where id=$1", [key]);
      } else {
        requireThat(s.reply, 409);
        await t(
          "update secrets set " +
            (owner ? "reveal_a" : "reveal_b") +
            "=true where id=$1",
          [key],
        );
      }
    });
    res.json({ ok: true });
  });

  api.put("/social/wall/:id", async (req, res) => {
    const post = id.parse(req.params.id),
      me = req.session.uid!;
    const action = z
      .discriminatedUnion("action", [
        z.strictObject({ action: z.literal("suggest"), track: trackId }),
        z.strictObject({
          action: z.enum(["approve", "decline"]),
          suggestion: id,
        }),
      ])
      .parse(req.body);
    await db.tx(async (t) => {
      const [v] = await t(
        "select s.owner,v.tracks from vinyl_posts v join social_posts s on v.post=s.id join social_profiles p on p.owner=s.owner and p.listed where v.post=$1 for update of v",
        [post],
      );
      requireThat(v);
      if (action.action === "suggest") {
        await pair(t, me, v.owner);
        const [contact] = await t(
          "select id from chat_pairs where status='accepted' and ((sender=$1 and recipient=$2) or (recipient=$1 and sender=$2))",
          [me, v.owner],
        );
        requireThat(contact, 403);
        await songExists(t, action.track);
        requireThat(
          v.tracks.length < 10 && !v.tracks.includes(action.track),
          409,
        );
        await t(
          "insert into wall_suggestions(post,pair,track) values($1,$2,$3) on conflict(post,pair) do update set track=excluded.track",
          [post, contact.id, action.track],
        );
        return;
      }
      requireThat(v.owner === me, 403);
      const [pick] = await t(
        "delete from wall_suggestions where post=$1 and id=$2 returning track",
        [post, action.suggestion],
      );
      requireThat(pick);
      if (action.action === "approve") {
        requireThat(
          v.tracks.length < 10 && !v.tracks.includes(pick.track),
          409,
        );
        await t("update vinyl_posts set tracks=$2 where post=$1", [
          post,
          JSON.stringify([...v.tracks, pick.track]),
        ]);
        await t(
          "delete from wall_suggestions where post=$1 and (track=$2 or $3)",
          [post, pick.track, v.tracks.length === 9],
        );
      }
    });
    res.json({ ok: true });
  });
  api.post("/social/wall", async (req, res) => {
    const v = z
      .strictObject({
        tracks: z.array(trackId).min(1).max(10).refine(distinct),
        caption: plain(180, 0),
        region: plain(50, 0),
      })
      .parse(req.body);
    const me = req.session.uid!;
    const p = await db.tx(async (t) => {
      await member(t, me);
      for (const k of v.tracks) await songExists(t, k);
      const [p] = await t(
        "insert into social_posts(owner,track,kind,caption) values($1,$2,'pick',$3) returning id",
        [me, v.tracks[0], v.caption],
      );
      await t("insert into vinyl_posts values($1,$2,$3)", [
        p.id,
        JSON.stringify(v.tracks),
        v.region,
      ]);
      return p;
    });
    res.status(201).json(p);
  });
  api.put("/social/duet/:peer", async (req, res) => {
    const peer = id.parse(req.params.peer),
      me = req.session.uid!;
    const { vote, track } = z
      .strictObject({ vote: z.enum(["up", "down", "clear"]), track: trackId })
      .parse(req.body);
    await db.tx(async (t) => {
      await pair(t, me, peer, false);
      const [chat] = await t(
        "select id from chat_pairs where status='accepted' and ((sender=$1 and recipient=$2) or (sender=$2 and recipient=$1))",
        [me, peer],
      );
      requireThat(chat, 403);
      await songExists(t, track);
      if (vote === "clear")
        await t(
          "delete from duet_votes where pair=$1 and person=$2 and track=$3",
          [chat.id, me, track],
        );
      else
        await t(
          "insert into duet_votes values($1,$2,$3,$4) on conflict(pair,person,track) do update set vote=excluded.vote",
          [chat.id, me, track, vote === "up" ? 1 : -1],
        );
    });
    res.json({ ok: true });
  });
  api.get("/social/duet/:peer", async (req, res) => {
    const peer = id.parse(req.params.peer);
    const rows = await db.q(
      `select v.track,sum(v.vote)::int score,coalesce(max(v.vote) filter(where v.person=$1),0) mine from chat_pairs c join duet_votes v on v.pair=c.id
 where c.status='accepted' and ((c.sender=$1 and c.recipient=$2) or (c.sender=$2 and c.recipient=$1)) group by v.track`,
      [req.session.uid, peer],
    );
    res.json(rows);
  });
}
