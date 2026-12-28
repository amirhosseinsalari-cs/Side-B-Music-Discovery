import type { Router } from "express";
import { z } from "zod";
import { plain, alerts } from "@mood/contracts";
import type { Store } from "../../db";
import { id } from "./domain";
import { requireThat } from "./reliability";

export function notices(api: Router, db: Store) {
  const q = db.q;
  api.post("/social/report/:peer", async (req, res) => {
    const peer = id.parse(req.params.peer),
      { reason } = z.strictObject({ reason: plain(300) }).parse(req.body);
    requireThat(peer !== req.session.uid);
    requireThat(
      (
        await q(
          "select 1 from social_profiles where owner=$1 and (listed or exists(select 1 from chat_pairs where (sender=$1 and recipient=$2) or (sender=$2 and recipient=$1)))",
          [peer, req.session.uid],
        )
      ).length,
    );
    await q(
      "insert into social_reports(reporter,peer,reason) values($1,$2,$3) on conflict do nothing",
      [req.session.uid, peer, reason],
    );
    res.json({ ok: true });
  });
  api.get("/admin/social-reports", async (_req, res) => {
    requireThat(res.locals.user.admin, 403);
    res.json(
      await q(
        "select r.id,p.alias,r.reason,r.created from social_reports r join social_profiles p on p.owner=r.peer where not resolved order by r.created",
      ),
    );
  });
  api.put("/admin/social-reports/:id", async (req, res) => {
    requireThat(res.locals.user.admin, 403);
    z.strictObject({}).parse(req.body);
    requireThat(
      (
        await q(
          "update social_reports set resolved=true where id=$1 returning id",
          [id.parse(req.params.id)],
        )
      ).length,
    );
    res.json({ ok: true });
  });
  api.get("/social/alerts", async (req, res) => {
    const me = req.session.uid!;
    const [prefs] = await q(
      "select muted,quiet from social_profiles where owner=$1",
      [me],
    );
    const events = await q(
      `select e.id,e.actor,e.kind,e.symbol,e.seen,e.updated,p.alias,t.label,
 coalesce(t.href,case when e.kind='follow' then '/connect?person=' else '/inbox?person=' end||e.actor) as href,
 (count(*) filter(where not seen) over())::int as total
 from social_events e join social_profiles p on p.owner=e.actor
 left join social_targets t on t.topic=e.topic
 where e.recipient=$1 and (e.kind<>'like' or t.topic is not null) and not ($2::jsonb ? e.kind)
 order by e.updated desc limit 100`,
      [me, JSON.stringify(prefs?.muted ?? [])],
    );
    const [unread] = await q(
      "select count(*)::int n from chat_messages m join chat_pairs c on c.id=m.pair where (c.sender=$1 or c.recipient=$1) and m.sender<>$1 and not m.seen",
      [me],
    );
    res.json({
      quiet: prefs?.quiet ?? false,
      muted: prefs?.muted ?? [],
      events,
      unread: events[0]?.total ?? 0,
      messages: unread.n,
    });
  });
  api.put("/social/alerts", async (req, res) => {
    const { event } = z.strictObject({ event: id.nullable() }).parse(req.body);
    await q(
      "update social_events set seen=true where recipient=$1 and ($2::uuid is null or id=$2)",
      [req.session.uid, event],
    );
    res.json({ ok: true });
  });
  api.put("/social/preferences", async (req, res) => {
    const { quiet, muted } = z
      .strictObject({
        quiet: z.boolean(),
        muted: z.array(z.enum(alerts)).max(alerts.length),
      })
      .parse(req.body);
    await q(
      "insert into social_profiles(owner,alias,quiet,muted) values($1,$2,$3,$4) on conflict(owner) do update set quiet=excluded.quiet,muted=excluded.muted",
      [req.session.uid, res.locals.user.name, quiet, JSON.stringify(muted)],
    );
    res.json({ ok: true });
  });
}
