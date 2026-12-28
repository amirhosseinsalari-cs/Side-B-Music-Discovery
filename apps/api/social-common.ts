import { requireThat } from "./reliability";
import type { Query } from "./domain";
import type { AlertKind, Counts } from "@mood/contracts";
export const day = "(now() at time zone 'UTC')::date";
export const blocked =
  "(select peer from social_blocks where owner=$1 union select owner from social_blocks where peer=$1)";
export async function lockPair(q: Query, me: string, peer: string) {
  requireThat(me !== peer, 422, "Choose another listener.");
  requireThat(
    (
      await q(
        "select id from users where id in ($1,$2) order by id for update",
        [me, peer],
      )
    ).length === 2,
  );
}
export async function pair(q: Query, me: string, peer: string, listed = true) {
  await lockPair(q, me, peer);
  requireThat(
    !(
      await q(
        "select 1 from social_blocks where (owner=$1 and peer=$2) or (owner=$2 and peer=$1)",
        [me, peer],
      )
    ).length,
  );
  if (listed)
    requireThat(
      (
        await q(
          "select 1 from social_profiles where owner in ($1,$2) and listed",
          [me, peer],
        )
      ).length === 2,
      403,
      "Join Connect to interact.",
    );
}
export async function songExists(q: Query, song?: string | null) {
  if (song)
    requireThat(
      (await q("select 1 from tracks where id=$1", [song])).length,
      422,
      "Choose a catalog song.",
    );
}
export async function notify(
  q: Query,
  actor: string,
  recipient: string,
  kind: AlertKind,
  key = "",
  symbol = "",
) {
  await q(
    `insert into social_events(actor,recipient,kind,topic,symbol,seen)
 select $1,$2,$3,$4,$5,coalesce((select muted ? $3 from social_profiles where owner=$2),false)
 on conflict(recipient,actor,kind,topic) do update set symbol=excluded.symbol,
 updated=now(),seen=excluded.seen where social_events.symbol<>excluded.symbol or excluded.kind in ('message','reply','request','accept')`,
    [actor, recipient, kind, key, symbol],
  );
}
export async function counts(q: Query, me: string, keys: string[]) {
  const result: Record<string, Counts> = {};
  if (!keys.length) return result;
  const rows = await q(
    `select t.topic,t.owner=$1 as own,e.symbol,count(e.actor)::int as n,bool_or(e.actor=$1) as mine
 from social_targets t left join social_events e on e.topic=t.topic and e.kind='like' and e.actor not in ${blocked}
 where t.topic=any($2::text[]) and t.owner not in ${blocked}
 group by t.topic,t.owner,e.symbol`,
    [me, keys],
  );
  for (const r of rows) {
    const info = (result[r.topic] ??= { own: r.own, mine: null, counts: {} });
    if (r.symbol) info.counts[r.symbol] = r.n;
    if (r.mine) info.mine = r.symbol;
  }
  return result;
}
