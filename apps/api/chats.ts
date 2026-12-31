import type { Router } from "express";
import { z } from "zod";
import { trackId, quotas, plain, gameMoods } from "@mood/contracts";
import type { Store } from "../../db";
import { id, type Query } from "./domain";
import { requireThat } from "./reliability";
import { notify, pair, songExists, day } from "./social-common";

async function consume(q: Query, me: string, key: "requests" | "messages") {
  const [user] = await q("select pro from social_profiles where owner=$1", [
    me,
  ]);
  const cap = quotas[user?.pro ? "pro" : "free"][key];
  const charged = await q(
    `insert into social_usage(owner,day,${key}) values($1,${day},1)
 on conflict(owner,day) do update set ${key}=social_usage.${key}+1
 where $2::int is null or social_usage.${key}<$2 returning owner`,
    [me, cap],
  );
  requireThat(charged.length, 429, "Daily limit reached. Resets at 00:00 UTC.");
}
async function thread(q: Query, me: string, peer: string) {
  const [row] = await q(
    `select * from chat_pairs where (sender=$1 and recipient=$2) or (sender=$2 and recipient=$1)`,
    [me, peer],
  );
  return row;
}
export function chats(api: Router, db: Store) {
  api.post("/social/chats/:peer", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { intro } = z
      .strictObject({ intro: trackId.nullable().default(null) })
      .parse(req.body);
    await db.tx(async (q) => {
      await pair(q, me, peer);
      requireThat(
        (
          await q("select 1 from social_profiles where owner=$1 and requests", [
            peer,
          ])
        ).length,
        403,
        "Requests are closed.",
      );
      const old = await thread(q, me, peer);
      if (old) {
        requireThat(
          old.status === "declined" && old.recipient === me,
          409,
          "Request unavailable.",
        );
        await q("delete from chat_pairs where id=$1", [old.id]);
      }
      await songExists(q, intro);
      await consume(q, me, "requests");
      await q(
        "insert into chat_pairs(sender,recipient,intro) values($1,$2,$3)",
        [me, peer, intro],
      );
      await notify(q, me, peer, "request");
    });
    res.status(201).json({ ok: true });
  });
  api.put("/social/chats/:peer", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { action } = z
      .strictObject({
        action: z.enum(["accept", "decline", "cancel", "close"]),
      })
      .parse(req.body);
    await db.tx(async (q) => {
      await pair(q, me, peer, false);
      const c = await thread(q, me, peer);
      requireThat(c);
      if (action === "close") {
        requireThat(c.status === "accepted", 409);
        await q("delete from chat_pairs where id=$1", [c.id]);
        await q(
          "delete from social_events where kind in ('message','accept','reply') and ((actor=$1 and recipient=$2) or (actor=$2 and recipient=$1))",
          [me, peer],
        );
        return;
      }
      requireThat(
        c.status === "pending" &&
          (action === "cancel" ? c.sender === me : c.recipient === me),
        403,
      );
      await q(
        "delete from social_events where actor=$1 and recipient=$2 and kind='request'",
        [c.sender, c.recipient],
      );
      if (action === "cancel")
        await q("delete from chat_pairs where id=$1", [c.id]);
      else {
        await q("update chat_pairs set status=$1,changed=now() where id=$2", [
          action === "accept" ? "accepted" : "declined",
          c.id,
        ]);
        if (action === "accept") await notify(q, me, peer, "accept");
      }
    });
    res.json({ ok: true });
  });
  api.get("/social/chats/:peer", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const rows = await db.q(
      `select c.id as chat,m.id,m.sender,m.body,m.song,m.created,
 exists(select 1 from chat_rounds where answer=m.id) as "isGuess",
 case when r.challenge is not null then jsonb_build_object(
 'second',r.second_song,'third',r.third_song,'guess',a.body,
 'mood',case when m.sender=$1 or (r.reveal and r.answer is not null) then r.mood end) end as challenge
 from chat_pairs c left join chat_messages m on c.id=m.pair
 left join chat_rounds r on r.challenge=m.id left join chat_messages a on a.id=r.answer
 where c.status='accepted' and
 ((c.sender=$1 and c.recipient=$2) or (c.recipient=$1 and c.sender=$2))
 order by m.created desc,m.id desc limit 100`,
      [me, peer],
    );
    requireThat(rows.length, 403, "Chat requires acceptance.");
    res.json(rows.filter((r) => r.id).reverse());
  });
  api.put("/social/chats/:peer/read", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { through } = z.strictObject({ through: id }).parse(req.body);
    await db.tx(async (q) => {
      await pair(q, me, peer, false);
      const c = await thread(q, me, peer);
      requireThat(c?.status === "accepted", 403);
      const [m] = await q(
        "select created from chat_messages where id=$1 and pair=$2",
        [through, c.id],
      );
      requireThat(m);
      await q(
        "update chat_messages set seen=true where pair=$1 and sender=$2 and created<=(select created from chat_messages where id=$3)",
        [c.id, peer, through],
      );
      await q(
        "update social_events set seen=true where actor=$1 and recipient=$2 and kind in ('message','reply') and not exists(select 1 from chat_messages where pair=$3 and sender=$1 and not seen)",
        [peer, me, c.id],
      );
    });
    res.json({ ok: true });
  });
  api.post("/social/chats/:peer/messages", async (req, res) => {
    const me = req.session.uid!,
      peer = id.parse(req.params.peer);
    const { body, song, clientId, challenge, guess } = z
      .strictObject({
        body: plain(600, 0).default(""),
        song: trackId.nullable().default(null),
        clientId: id,
        challenge: z
          .strictObject({
            second: trackId,
            third: trackId,
            mood: z.enum(gameMoods),
            reveal: z.boolean().default(true),
          })
          .optional(),
        guess: z
          .strictObject({ round: id, mood: z.enum(gameMoods) })
          .optional(),
      })
      .refine((v) => {
        if (v.guess) return !v.body && !v.song && !v.challenge;
        if (v.challenge)
          return (
            !!v.song &&
            !v.body &&
            new Set([v.song, v.challenge.second, v.challenge.third]).size === 3
          );
        return !!(v.body || v.song);
      })
      .parse(req.body);
    const result = await db.tx(async (q) => {
      await pair(q, me, peer, false);
      const c = await thread(q, me, peer);
      requireThat(c?.status === "accepted", 403, "Chat requires acceptance.");
      const [old] = await q(
        "select id,pair from chat_messages where sender=$1 and client_id=$2",
        [me, clientId],
      );
      if (old) {
        requireThat(old.pair === c.id, 409);
        return { id: old.id };
      }
      await songExists(q, song);
      if (challenge) {
        await songExists(q, challenge.second);
        await songExists(q, challenge.third);
      }
      if (guess)
        requireThat(
          (
            await q(
              "select 1 from chat_rounds r join chat_messages m on m.id=r.challenge where r.challenge=$1 and m.sender=$2 and m.pair=$3 and r.answer is null for update of r",
              [guess.round, peer, c.id],
            )
          ).length,
          409,
          "This item is unavailable.",
        );
      await consume(q, me, "messages");
      const [m] = await q(
        "insert into chat_messages(pair,sender,body,song,client_id) values($1,$2,$3,$4,$5) returning id",
        [c.id, me, guess?.mood ?? body, song, clientId],
      );
      if (challenge)
        await q(
          "insert into chat_rounds(challenge,second_song,third_song,mood,reveal) values($1,$2,$3,$4,$5)",
          [
            m.id,
            challenge.second,
            challenge.third,
            challenge.mood,
            challenge.reveal,
          ],
        );
      if (guess)
        await q("update chat_rounds set answer=$2 where challenge=$1", [
          guess.round,
          m.id,
        ]);
      await q("update chat_pairs set changed=now() where id=$1", [c.id]);
      await notify(q, me, peer, song ? "reply" : "message");
      return m;
    });
    res.status(201).json(result);
  });
}
