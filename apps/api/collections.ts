import type { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  tags,
  plain,
  trackId,
  distinct,
  choices,
  naming,
  persianGenerated,
  type Track,
} from "@mood/contracts";
import {
  owned,
  verify,
  activity,
  id,
  collection,
  confirm,
  context,
} from "./domain";
import type { Store } from "../../db";
import { requireThat } from "./reliability";
import type { AI } from "./ai";
const fields = z.strictObject({
  name: plain(80),
  description: plain(240, 0).default(""),
  tags: tags.refine((t) => t.length > 0),
});
export const shareToken = () => randomBytes(24).toString("base64url");
export function collections(api: Router, db: Store, ai: AI) {
  const q = db.q;
  api.get("/collections", async (req, res) => {
    const { tag } = z
      .strictObject({ tag: z.enum(choices).optional() })
      .parse(req.query);
    const rows = await q(
      "select id from collections where owner=$1 and ($2::text is null or tags ? $2) order by name",
      [req.session.uid, tag ?? null],
    );
    res.json(
      await Promise.all(rows.map((r) => collection(q, r.id, req.session.uid))),
    );
  });
  api.post("/collections", async (req, res) => {
    const { name, description, tags, source } = fields
      .extend({ source: id.optional() })
      .parse(req.body);
    if (source)
      requireThat(
        (
          await q("select 1 from moods where owner=$1 and id=$2", [
            req.session.uid,
            source,
          ])
        ).length,
      );
    const [row] = await q(
      "insert into collections(owner,name,description,tags,source) values($1,$2,$3,$4,$5) returning id",
      [
        req.session.uid,
        name,
        description,
        JSON.stringify(tags),
        source ?? null,
      ],
    );
    res.status(201).json(await collection(q, row.id, req.session.uid));
  });
  api.get("/collections/:id", async (req, res) => {
    const row = await collection(q, id.parse(req.params.id), req.session.uid);
    requireThat(row);
    res.json(row);
  });
  api.patch("/collections/:id", async (req, res) => {
    const { name, description, tags } = fields.parse(req.body),
      cid = id.parse(req.params.id);
    await db.tx(async (t) => {
      const row = await owned(t, req.session.uid!, cid);
      const s = row.suggestion;
      const labels = {
        title:
          s?.title === name
            ? s.source
            : row.name === name
              ? row.provenance.title
              : null,
        summary:
          s?.summary === description
            ? s.source
            : row.description === description
              ? row.provenance.summary
              : null,
      };
      await t(
        "update collections set name=$1,description=$2,tags=$3,provenance=$4 where id=$5",
        [name, description, JSON.stringify(tags), JSON.stringify(labels), cid],
      );
    });
    res.json(await collection(q, cid, req.session.uid));
  });
  api.delete("/collections/:id", async (req, res) => {
    confirm.parse(req.body);
    requireThat(
      (
        await q(
          "delete from collections where owner=$1 and id=$2 returning id",
          [req.session.uid, id.parse(req.params.id)],
        )
      ).length,
    );
    res.json({ ok: true });
  });
  for (const method of ["put", "delete"] as const)
    api[method]("/collections/:id/tracks/:track", async (req, res) => {
      const owner = req.session.uid!,
        cid = id.parse(req.params.id),
        track = trackId.parse(req.params.track);
      const { source } = z.strictObject({ source: context }).parse(req.body);
      await db.tx(async (t) => {
        await owned(t, owner, cid);
        if (method === "put") {
          await verify(t, owner, track, source);
          const inserted = await t(
            "insert into collection_tracks select $1,$2,coalesce(max(position),-1)+1 from collection_tracks where collection=$1 on conflict(collection,track) do nothing returning track",
            [cid, track],
          );
          if (inserted.length) await activity(t, owner, track, "add", source);
        } else {
          await t(
            "delete from collection_tracks where collection=$1 and track=$2",
            [cid, track],
          );
          await t(
            "update collections set token=null where id=$1 and not exists(select 1 from collection_tracks where collection=$1)",
            [cid],
          );
        }
      });
      res.json({ ok: true });
    });
  api.put("/collections/:id/order", async (req, res) => {
    const cid = id.parse(req.params.id),
      { tracks } = z
        .strictObject({ tracks: z.array(trackId).max(500).refine(distinct) })
        .parse(req.body);
    await db.tx(async (t) => {
      await owned(t, req.session.uid!, cid);
      const current = await t(
        "select track from collection_tracks where collection=$1",
        [cid],
      );
      requireThat(
        current.length === tracks.length &&
          current.every((r) => tracks.includes(r.track)),
        409,
        "Refresh to see the current list.",
      );
      for (const [index, track] of tracks.entries())
        await t(
          "update collection_tracks set position=$1 where track=$2 and collection=$3",
          [index, track, cid],
        );
    });
    res.json({ ok: true });
  });
  api.post("/collections/:id/suggest-name", async (req, res) => {
    const { locale } = z
      .strictObject({ locale: z.enum(["en", "fa"]).default("en") })
      .parse(req.body);
    const cid = id.parse(req.params.id),
      row = await collection(q, cid, req.session.uid);
    requireThat(row && row.moderation !== "deleted");
    requireThat(row.items.length, 422, "Add tracks first.");
    const copy = await ai.name(row.tags, row.items as Track[]);
    // Keep the suggestion in the language the editor sees, so saving unedited
    // Persian copy keeps its source label and never rewrites an owner's edits.
    const suggestion =
      locale === "fa"
        ? naming.parse({
            title: persianGenerated(copy.value.title),
            summary: persianGenerated(copy.value.summary),
          })
        : copy.value;
    const fields = { ...suggestion, source: copy.source };
    await q(
      "update collections set suggestion=$1 where id=$2 and moderation!='deleted'",
      [JSON.stringify(fields), cid],
    );
    res.json({ ...fields, fallback: copy.fallback });
  });
  api.post("/collections/:id/publication", async (req, res) => {
    confirm.parse(req.body);
    const token = await db.tx(async (t) => {
      const [user] = await t(
        "select curator from users where id=$1 for update",
        [req.session.uid],
      );
      requireThat(user.curator, 403, "Enable Curator mode in Profile first.");
      const row = await owned(t, req.session.uid!, id.parse(req.params.id));
      requireThat(
        row.moderation === "active",
        403,
        "This collection cannot be published.",
      );
      requireThat(
        row.name &&
          (
            await t("select 1 from collection_tracks where collection=$1", [
              row.id,
            ])
          ).length,
        422,
        "Add a track first.",
      );
      const token = row.token || shareToken();
      await t("update collections set token=$1 where id=$2", [token, row.id]);
      return token;
    });
    res.json({ token });
  });
  api.delete("/collections/:id/publication", async (req, res) => {
    z.strictObject({}).parse(req.body);
    requireThat(
      (
        await q(
          "update collections set token=null where owner=$1 and id=$2 returning id",
          [req.session.uid, id.parse(req.params.id)],
        )
      ).length,
    );
    res.json({ ok: true });
  });
}
