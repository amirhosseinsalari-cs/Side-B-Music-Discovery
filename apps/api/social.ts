import type { Router } from "express";
import sharp from "sharp";
import { z } from "zod";
import { profileSettings, reactions, trackId, plain } from "@mood/contracts";
import type { Store } from "../../db";
import { id } from "./domain";
import { Failure, Limit, requireThat } from "./reliability";
import { chats } from "./chats";
import { notices } from "./notices";
import { lab } from "./lab";
import { community } from "./community";
import {
  lockPair,
  pair,
  notify,
  counts,
  songExists,
  day,
  blocked,
} from "./social-common";
const topic = z
  .string()
  .max(135)
  .regex(/^(pick|pin|card|set):[\w-]+(?::fixture:\d{2})?$/);
const editProfile = profileSettings.extend({
  photo: z
    .string()
    .max(500000)
    .regex(/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/)
    .nullable()
    .optional(),
});
async function photoData(photo: string | null) {
  let value = null;
  if (photo) {
    try {
      const bytes = Buffer.from(photo.split(",")[1], "base64");
      requireThat(
        ["ffd8ff", "89504e", "524946"].includes(
          bytes.subarray(0, 3).toString("hex"),
        ),
      );
      const image = sharp(bytes, {
        limitInputPixels: 16000000,
        failOn: "error",
      });
      const meta = await image.metadata();
      requireThat(["jpeg", "webp", "png"].includes(meta.format ?? ""));
      const output = await image
        .rotate()
        .resize(192, 192, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer();
      value = "data:image/webp;base64," + output.toString("base64");
    } catch {
      throw new Failure(422, "Choose a valid photo.");
    }
  }

  return value;
}
const projection =
  "p.owner id,p.alias,p.bio,p.photo,p.vibe,p.pin,p.genres,p.accent,p.listed,p.pro";
export function social(api: Router, db: Store, env: string) {
  const q = db.q,
    limit = new Limit(90);
  api.use("/social", (req, _res, next) => {
    if (req.method !== "GET") limit.take(req.session.uid!);
    next();
  });
  api.get("/social", async (req, res) => {
    const me = req.session.uid!;
    const [mine] = await q(
      "select " +
        projection +
        ",p.requests from social_profiles p where owner=$1",
      [me],
    );
    const people = await q(
      `select ${projection},
 (p.requests and not exists(select 1 from chat_pairs where sender=$1 and recipient=p.owner and status='declined')) as requests,
 exists(select 1 from social_events where kind='follow' and recipient=p.owner and actor=$1) following,
 (select count(*)::int from social_events where kind='follow' and recipient=p.owner) followers
 from social_profiles p where p.owner<>$1 and p.owner not in ${blocked} and
 (p.listed or exists(select 1 from chat_pairs c where c.status='accepted' and
 ((c.sender=$1 and c.recipient=p.owner) or (c.recipient=$1 and c.sender=p.owner))))
 order by p.alias,p.owner`,
      [me],
    );
    const posts = await q(
      `select s.id,s.owner,s.track,s.kind,s.caption,s.created,s.day::text,v.tracks,v.region,
 coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'track',x.track)) from wall_suggestions x
 join chat_pairs cp on cp.id=x.pair where x.post=s.id and cp.status='accepted' and (cp.sender=$1 or cp.recipient=$1)),'[]') suggestions
 from social_posts s
 left join vinyl_posts v on v.post=s.id
 join social_profiles p on p.owner=s.owner and p.listed where s.owner not in ${blocked}
 and (s.kind<>'story' or s.created>now()-interval '24 hours')
 order by s.created desc limit 100`,
      [me],
    );
    const threads = await q(
      `select id,case when sender=$1 then recipient else sender end peer,recipient=$1 incoming,status,intro,changed,
 (select count(*)::int from chat_messages m where m.pair=c.id and sender<>$1 and not seen) unread
 from chat_pairs c where (sender=$1 or recipient=$1) and status<>'declined' order by changed desc`,
      [me],
    );
    const songs = await q(
      `select id,data->>'title' title,data->>'artist' artist,data->>'coverUrl' as "coverUrl",data->'tags' tags,data->'genres' genres from tracks order by title`,
    );
    const [usage] = await q(
      "select requests,messages from social_usage where owner=$1 and day=" +
        day,
      [me],
    );
    const blocks = await q(
      "select b.peer as id,coalesce(p.alias,'Listener') alias from social_blocks b left join social_profiles p on p.owner=b.peer where b.owner=$1",
      [me],
    );
    const likes = await counts(q, me, [
      ...posts.map((p) => "pick:" + p.id),
      ...[...people, mine]
        .filter((p) => p?.pin && p.listed)
        .map((p) => "pin:" + p.id + ":" + p.pin),
    ]);
    const [today] = await q("select " + day + "::text as today");
    const [total] = await q(
      "select count(*)::int as n from social_events where kind='follow' and recipient=$1",
      [me],
    );
    res.json({
      me: {
        id: me,
        alias: res.locals.user.name,
        bio: "",
        accent: "mango",
        genres: [],
        pin: null,
        vibe: "",
        photo: null,
        listed: false,
        pro: false,
        requests: true,
        ...mine,
        followers: total.n,
        following: false,
      },
      people: people.map((p) =>
        p.listed
          ? p
          : {
              id: p.id,
              alias: p.alias,
              photo: null,
              genres: [],
              listed: false,
              requests: false,
              accent: "night",
              vibe: "",
              pin: null,
              bio: "",
              followers: 0,
              following: false,
            },
      ),
      songs,
      posts,
      chats: threads,
      likes,
      usage: usage ?? { requests: 0, messages: 0 },
      day: today.today,
      blocked: blocks,
    });
  });
  api.put("/social/profile", async (req, res) => {
    const v = editProfile.parse(req.body),
      photo = v.photo === undefined ? undefined : await photoData(v.photo),
      me = req.session.uid!;
    await db.tx(async (t) => {
      await t("select id from users where id=$1 for update", [me]);
      await songExists(t, v.pin);
      await t(
        `insert into social_profiles(owner,alias,accent,genres,bio,pin,vibe,listed,requests)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(owner) do update set
 alias=excluded.alias,accent=excluded.accent,genres=excluded.genres,bio=excluded.bio,pin=excluded.pin,
 vibe=excluded.vibe,listed=excluded.listed,requests=excluded.requests`,
        [
          me,
          v.alias,
          v.accent,
          JSON.stringify(v.genres),
          v.bio,
          v.pin,
          v.vibe,
          v.listed,
          v.requests,
        ],
      );
      if (photo !== undefined)
        await t("update social_profiles set photo=$2 where owner=$1", [
          me,
          photo,
        ]);
      if (!v.listed || !v.requests) {
        await t(
          "delete from chat_pairs where status='pending' and (recipient=$1 or (sender=$1 and $2))",
          [me, !v.listed],
        );
        await t(
          "delete from social_events where kind='request' and (recipient=$1 or (actor=$1 and $2))",
          [me, !v.listed],
        );
      }
      if (!v.listed)
        await t(
          "delete from social_events where (kind='follow' and (actor=$1 or recipient=$1)) or (kind='like' and actor=$1)",
          [me],
        );
    });
    res.json({ ok: true });
  });
  api.put("/social/plan", async (req, res) => {
    requireThat(env === "demo" || env === "test", 403);
    const { pro } = z.strictObject({ pro: z.boolean() }).parse(req.body);
    await q(
      "insert into social_profiles(owner,alias,pro) values($1,$2,$3) on conflict(owner) do update set pro=excluded.pro",
      [req.session.uid, res.locals.user.name, pro],
    );
    res.json({ pro });
  });
  api.post("/social/posts", async (req, res) => {
    const { track, kind, caption } = z
      .strictObject({
        track: trackId,
        kind: z.enum(["pick", "story", "daily"]),
        caption: plain(240, 0),
      })
      .parse(req.body);
    const [row] = await db.tx(async (t) => {
      await t("select id from users where id=$1 for update", [req.session.uid]);
      requireThat(
        (
          await t("select 1 from social_profiles where owner=$1 and listed", [
            req.session.uid,
          ])
        ).length,
        403,
        "Join Connect to interact.",
      );
      await songExists(t, track);
      return t(
        "insert into social_posts(owner,track,kind,caption) values($1,$2,$3,$4) on conflict do nothing returning id",
        [req.session.uid, track, kind, caption],
      );
    });
    requireThat(row, 409, "You already answered today.");
    res.status(201).json(row);
  });
  api.delete("/social/posts/:id", async (req, res) => {
    const key = id.parse(req.params.id);
    await db.tx(async (t) => {
      requireThat(
        (
          await t(
            "delete from social_posts where id=$1 and owner=$2 returning id",
            [key, req.session.uid],
          )
        ).length,
      );
      await t("delete from social_events where topic=$1", ["pick:" + key]);
    });
    res.json({ ok: true });
  });
  api.post("/social/reactions", async (req, res) => {
    const { keys } = z
      .strictObject({ keys: z.array(topic).max(200) })
      .parse(req.body);
    res.json(await counts(q, req.session.uid!, keys));
  });
  api.put("/social/react", async (req, res) => {
    const { key, symbol } = z
      .strictObject({ key: topic, symbol: z.enum(reactions).nullable() })
      .parse(req.body);
    const me = req.session.uid!;
    await db.tx(async (t) => {
      const [target] = await t(
        "select owner from social_targets where topic=$1",
        [key],
      );
      requireThat(target);
      await pair(t, me, target.owner, false);
      requireThat(
        (
          await t("select 1 from social_profiles where owner=$1 and listed", [
            me,
          ])
        ).length,
        403,
        "Join Connect to interact.",
      );
      requireThat(
        (
          await t("select 1 from social_targets where topic=$1 and owner=$2", [
            key,
            target.owner,
          ])
        ).length,
      );
      if (symbol) await notify(t, me, target.owner, "like", key, symbol);
      else
        await t(
          "delete from social_events where kind='like' and actor=$1 and topic=$2",
          [me, key],
        );
    });
    res.json((await counts(q, me, [key]))[key] ?? null);
  });
  api.put("/social/follow/:peer", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { follow } = z.strictObject({ follow: z.boolean() }).parse(req.body);
    await db.tx(async (t) => {
      await pair(t, me, peer);
      if (follow) await notify(t, me, peer, "follow");
      else
        await t(
          "delete from social_events where kind='follow' and actor=$1 and recipient=$2",
          [me, peer],
        );
    });
    res.json({ ok: true });
  });
  api.put("/social/block/:peer", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { block } = z.strictObject({ block: z.boolean() }).parse(req.body);
    await db.tx(async (t) => {
      await lockPair(t, me, peer);
      if (!block)
        return t("delete from social_blocks where owner=$1 and peer=$2", [
          me,
          peer,
        ]);
      await t(
        "insert into social_blocks values($1,$2) on conflict do nothing",
        [me, peer],
      );
      await t(
        "delete from chat_pairs where (sender=$1 and recipient=$2) or (sender=$2 and recipient=$1)",
        [me, peer],
      );
      await t(
        "delete from social_events where (actor=$1 and recipient=$2) or (actor=$2 and recipient=$1)",
        [me, peer],
      );
    });
    res.json({ ok: true });
  });
  notices(api, db);
  lab(api, db, env);
  community(api, db);
  chats(api, db);
}
