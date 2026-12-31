import { z } from "zod";
import type { Store } from "../../db";
import type { Track } from "@mood/contracts";
import { requireThat } from "./reliability";
import { blocked } from "./social-common";
export const id = z.uuid();
export const token = z.string().regex(/^[\w-]{32}$/);
export const confirm = z.strictObject({ confirm: z.literal(true) });
export const context = z
  .strictObject({ mood: id, revision: z.number().int().nonnegative() })
  .optional();
export type Query = Store["q"];
export async function verify(
  q: Query,
  owner: string,
  track: string,
  source?: z.infer<typeof context>,
) {
  if (source) {
    const [d] = await q(
      "select result from moods join discoveries using(id) where owner=$1 and id=$2 and revision=$3",
      [owner, source.mood, source.revision],
    );
    requireThat(d?.result.items.some((t: Track) => t.id === track));
  } else {
    const [row] = await q(
      `select 1 from favorites where owner=$1 and track=$2
 union all select 1 from mixes where owner=$1 and (result->'items') @> jsonb_build_array(jsonb_build_object('id',$2::text))
 union all select 1 from collections c join collection_tracks ct on ct.collection=c.id join users u on u.id=c.owner
 where ct.track=$2 and (c.owner=$1 or (c.token is not null and u.curator and c.moderation='active'))
 union all select 1 from cards c join card_tracks ct on ct.card=c.id where c.owner=$1 and ct.track=$2
 union all select 1 from social_posts s join social_targets t on t.topic='pick:'||s.id
 left join vinyl_posts v on v.post=s.id
 where (s.track=$2 or v.tracks ? $2) and s.owner not in ${blocked}
 union all select 1 from social_profiles p where p.listed and p.pin=$2 and p.owner not in ${blocked}
 union all select 1 from chat_pairs c join chat_messages m on m.pair=c.id
 left join chat_rounds r on r.challenge=m.id
 where c.status='accepted' and (c.sender=$1 or c.recipient=$1) and $2 in (m.song,r.second_song,r.third_song)`,
      [owner, track],
    );
    requireThat(row, 404, "Reopen the track from your results.");
  }
}
export function activity(
  q: Query,
  owner: string,
  track: string,
  kind: string,
  source?: z.infer<typeof context>,
) {
  return q(
    "insert into activities(owner,mood,track,kind) values($1,$2,$3,$4)",
    [owner, source?.mood ?? null, track, kind],
  );
}
export const visible = `c.token is not null and c.moderation='active' and u.curator`;
export async function collection(q: Query, cid: string, owner?: string) {
  const [row] = await q(
    `select c.id,c.name,c.description,c.tags,c.token,c.moderation,c.provenance,u.name as curator,
 (select count(*)::int from follows where collection=c.id) followers,
 coalesce((select jsonb_agg(t.data order by ct.position) from collection_tracks ct join tracks t on t.id=ct.track where ct.collection=c.id),'[]') items
 from collections c join users u on c.owner=u.id where c.id=$1 and ${owner ? "c.owner=$2" : visible}`,
    owner ? [cid, owner] : [cid],
  );
  if (!row || owner) return row;
  const { id, name, description, tags, provenance, curator, items } = row;
  return {
    id,
    name,
    description,
    tags,
    provenance,
    curator,
    items: items.map(publicTrack),
  };
}
export function publicTrack(t: Track) {
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    coverUrl: t.coverUrl,
    previewRef: t.previewRef,
  };
}
export async function owned(q: Query, owner: string, cid: string) {
  const [row] = await q(
    "select * from collections where owner=$1 and id=$2 and moderation!='deleted' for update",
    [owner, cid],
  );
  requireThat(row);
  return row;
}
