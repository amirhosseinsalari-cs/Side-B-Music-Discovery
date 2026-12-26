import { randomUUID } from "node:crypto";
import type { Router } from "express";
import { z } from "zod";
import { distinct, plain, trackId, reasons, type Track } from "@mood/contracts";
import {
  collection,
  id,
  token,
  confirm,
  visible,
  publicTrack,
  type Query,
} from "./domain";
import { shareToken } from "./collections";
import type { Store } from "../../db";
import type { AI } from "./ai";
import { requireThat } from "./reliability";

async function active(q: Query, cid: string) {
  requireThat(
    (
      await q(
        `select c.id from collections c join users u on u.id=c.owner where c.id=$1 and ${visible} for update of c`,
        [cid],
      )
    ).length,
  );
}
export function sharing(api: Router, db: Store, ai: AI) {
  const q = db.q;
  api.get("/public/collections/:token", async (req, res) => {
    requireThat(token.safeParse(req.params.token).success);
    const [row] = await q("select id from collections where token=$1", [
      req.params.token,
    ]);
    requireThat(row);
    const data = await collection(q, row.id);
    requireThat(
      data &&
        (
          await q("select 1 from collections where id=$1 and token=$2", [
            row.id,
            req.params.token,
          ])
        ).length,
    );
    res.json(data);
  });
  api.get("/following", async (req, res) => {
    const rows = await q("select collection from follows where owner=$1", [
      req.session.uid,
    ]);
    res.json(
      await Promise.all(
        rows.map(
          async (r) =>
            (await collection(q, r.collection)) || {
              id: r.collection,
              unavailable: true,
            },
        ),
      ),
    );
  });
  api.put("/following/:id", async (req, res) => {
    z.strictObject({}).parse(req.body);
    const cid = id.parse(req.params.id);
    await db.tx(async (t) => {
      await active(t, cid);
      await t("insert into follows values($1,$2) on conflict do nothing", [
        req.session.uid,
        cid,
      ]);
    });
    res.json({ ok: true });
  });
  api.delete("/following/:id", async (req, res) => {
    z.strictObject({}).parse(req.body);
    await q("delete from follows where owner=$1 and collection=$2", [
      req.session.uid,
      id.parse(req.params.id),
    ]);
    res.json({ ok: true });
  });
  api.post("/collections/:id/reports", async (req, res) => {
    const cid = id.parse(req.params.id),
      { reason, note } = z
        .strictObject({
          reason: z.enum(reasons),
          note: plain(300, 0).default(""),
        })
        .parse(req.body);
    const result = await db.tx(async (t) => {
      await active(t, cid);
      const [row] = await t(
        "insert into reports(reporter,collection,reason,note) values($1,$2,$3,$4) on conflict do nothing returning id,status",
        [req.session.uid, cid, reason, note],
      );
      requireThat(row, 409, "You have already reported this collection.");
      return row;
    });
    res.status(201).json(result);
  });
  api.get(["/admin/reports", "/admin/reports/:id"], async (req, res) => {
    const { status } = z
      .strictObject({
        status: z.enum(["open", "resolved", "dismissed"]).optional(),
      })
      .parse(req.query);
    const rid = (req.params as { id?: string }).id;
    const rows = await q(
      "select id,reason,note,collection,created,status from reports where ($1::text is null or status=$1) and ($2::uuid is null or id=$2) order by created",
      [status ?? null, rid ? id.parse(rid) : null],
    );
    const list = await Promise.all(
      rows.map(async (r) => ({
        ...r,
        content: (await collection(q, r.collection)) ?? null,
      })),
    );
    requireThat(!rid || list.length);
    res.json(rid ? list[0] : list);
  });
  api.post("/admin/reports/:id/decision", async (req, res) => {
    const { action } = z
      .strictObject({ action: z.enum(["dismiss", "hide", "delete"]) })
      .parse(req.body);
    await db.tx(async (t) => {
      const [r] = await t("select * from reports where id=$1 for update", [
        id.parse(req.params.id),
      ]);
      requireThat(r);
      requireThat(r.status === "open", 409, "Already reviewed.");
      if (action !== "dismiss") {
        await active(t, r.collection);
        if (action === "hide")
          await t(
            "update collections set token=null,moderation='hidden' where id=$1",
            [r.collection],
          );
        else {
          await t("delete from collection_tracks where collection=$1", [
            r.collection,
          ]);
          await t(
            "update collections set token=null,moderation='deleted',name='Removed collection',description='',tags='[]',provenance='{}',suggestion=null,source=null where id=$1",
            [r.collection],
          );
        }
      }
      await t(
        "insert into moderation_events(actor,target,action,reason) values($1,$2,$3,$4)",
        [req.session.uid, r.collection, action, r.reason],
      );
      await t("update reports set status=$1 where id=$2", [
        action === "dismiss" ? "dismissed" : "resolved",
        r.id,
      ]);
    });
    res.json({ ok: true });
  });
  api.post(["/cards", "/cards/preview"], async (req, res) => {
    const preview = req.path.endsWith("/preview");
    const data = z
      .strictObject({
        mood: id,
        revision: z.number().int().nonnegative(),
        tracks: z.array(trackId).min(1).max(5).refine(distinct),
        shareText: z.boolean().default(false),
        shareEmoji: z.boolean().default(false),
        confirmPrivate: z.boolean().default(false),
        confirm: z.boolean().optional(),
        draft: id.optional(),
      })
      .parse(req.body);
    const [row] = await q(
      "select input,result from moods join discoveries using(id) where id=$1 and owner=$2 and revision=$3",
      [data.mood, req.session.uid, data.revision],
    );
    requireThat(row);
    const items = data.tracks.map(
      (key) => row.result.items.find((t: Track) => t.id === key) as Track,
    );
    requireThat(items.every(Boolean), 422, "Choose only current results.");
    requireThat(preview || data.confirm, 422, "Confirm publication first.");
    requireThat(
      preview || !(data.shareText || data.shareEmoji) || data.confirmPrivate,
      422,
      "Confirm sharing your mood separately.",
    );
    const shared = {
      text: data.shareText ? row.input.text : undefined,
      emoji: data.shareEmoji ? row.input.emoji : undefined,
    };
    const selection = data.tracks.join(",");
    const draft = req.session.cardDraft;
    if (data.draft)
      requireThat(
        draft &&
          draft.id === data.draft &&
          draft.selection === selection &&
          draft.expires > Date.now(),
        409,
        "Preview this card again.",
      );
    const copy = data.draft && draft ? draft.copy : await ai.card(items);
    if (preview) {
      const draftId = randomUUID();
      req.session.cardDraft = {
        id: draftId,
        selection,
        expires: Date.now() + 300000,
        copy,
      };
      res.json({
        draft: draftId,
        caption: copy.value.caption,
        source: copy.source,
        shared,
        items: items.map(publicTrack),
      });
      return;
    }
    const card = await db.tx(async (t) => {
      requireThat(
        (
          await t(
            "select id from discoveries where id=$1 and revision=$2 for update",
            [data.mood, data.revision],
          )
        ).length,
        409,
        "Results changed.",
      );
      const [card] = await t(
        "insert into cards(owner,token,caption,provenance,shared) values($1,$2,$3,$4,$5) returning id,token,caption,provenance,shared",
        [
          req.session.uid,
          shareToken(),
          copy.value.caption,
          copy.source,
          JSON.stringify(shared),
        ],
      );
      for (const [i, track] of data.tracks.entries())
        await t("insert into card_tracks values($1,$2,$3)", [
          card.id,
          track,
          i,
        ]);
      return card;
    });
    delete req.session.cardDraft;
    res
      .status(201)
      .json({
        ...card,
        fallback: copy.fallback,
        items: items.map(publicTrack),
      });
  });
  api.get("/cards", async (req, res) => {
    res.json(
      await q(
        "select id,token,caption,provenance,shared from cards where owner=$1",
        [req.session.uid],
      ),
    );
  });
  api.delete("/cards/:id", async (req, res) => {
    confirm.parse(req.body);
    requireThat(
      (
        await q("delete from cards where owner=$1 and id=$2 returning id", [
          req.session.uid,
          id.parse(req.params.id),
        ])
      ).length,
    );
    res.json({ ok: true });
  });
  api.get("/public/cards/:token", async (req, res) => {
    requireThat(token.safeParse(req.params.token).success);
    const [card] = await q(
      "select c.caption,c.provenance,c.shared,jsonb_agg(t.data order by ct.position) items from cards c join card_tracks ct on ct.card=c.id join tracks t on t.id=ct.track where c.token=$1 group by c.id",
      [token.parse(req.params.token)],
    );
    requireThat(card);
    res.json({ ...card, items: card.items.map(publicTrack) });
  });
}
