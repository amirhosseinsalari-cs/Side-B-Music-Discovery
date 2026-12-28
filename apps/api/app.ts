import express, { type ErrorRequestHandler, type Request } from "express";
import session from "express-session";
import helmet from "helmet";
import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { mood, message, trackId, choices, delta, plain } from "@mood/contracts";
import { SessionStore, type Store } from "../../db";
import { config, type Config } from "./config";
import { Failure, requireThat, Limit, logger } from "./reliability";
import { id, context, verify, activity, confirm } from "./domain";
import { AI, MockModel } from "./ai";
import { Discovery } from "./discovery";
import { Gateway, MockCatalog, memoryCache, type Cache } from "./catalog";
import { collections } from "./collections";
import { sharing } from "./sharing";
import { social } from "./social";
import { metrics } from "./metrics";

const account = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
});
const uid = (req: Request) => req.session.uid!;
const empty = z.strictObject({});
export async function createApp(
  db: Store,
  c: Config = config(),
  cache: Cache = memoryCache(),
) {
  const app = express(),
    api = express.Router({ caseSensitive: true }),
    q = db.q;
  const log = logger(db),
    model = new MockModel(c.MOCK_FAILURE),
    adapter = new MockCatalog(c.MOCK_FAILURE);
  const gateway = new Gateway(adapter, cache, c, log),
    ai = new AI(model, c, log),
    discovery = new Discovery(db, gateway, ai, c.APP_TIMEZONE);
  const failures = new Limit(6),
    searches = new Limit(c.SEARCH_LIMIT_PER_MINUTE);
  const dummy = await argon2.hash(randomUUID());
  app.disable("x-powered-by");
  app.use(helmet(), (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    res.locals.requestId = randomUUID();
    next();
  });
  app.put("/api/social/profile", express.json({ limit: "512kb" }));
  app.use(express.json({ limit: "16kb" }));
  app.use(
    session({
      store: new SessionStore(db),
      secret: c.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      name: "mood.sid",
      cookie: {
        sameSite: "lax",
        httpOnly: true,
        secure: c.APP_ENV === "production",
        maxAge: 86400000,
      },
    }),
  );
  app.use("/api", api);
  api.get("/health", async (_req, res) => {
    await q("select 1");
    res.json({ ok: true, demo: true });
  });
  api.use((req, _res, next) => {
    if (!["GET", "HEAD"].includes(req.method)) {
      requireThat(
        req.get("X-Mood-Request") === "1" &&
          (!req.get("origin") || req.get("origin") === c.APP_ORIGIN),
        403,
        "Reload the page to continue.",
      );
      requireThat(req.is("application/json"), 400, "Send JSON.");
    }
    next();
  });
  api.post("/auth/register", async (req, res) => {
    const { email, password } = account.parse(req.body);
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    const row = await q(
      "insert into users(email,password) values($1,$2) on conflict do nothing returning id",
      [email, hash],
    );
    requireThat(
      row.length,
      409,
      "This email is already registered. Sign in instead.",
    );
    res.status(201).json({ registered: true });
  });
  api.post("/auth/login", async (req, res) => {
    const { email, password } = account.parse(req.body);
    failures.take(email);
    const [user] = await q("select id,password from users where email=$1", [
      email,
    ]);
    const valid = await argon2.verify(user?.password ?? dummy, password);
    requireThat(valid && user, 401, "Email or password is incorrect.");
    failures.reset(email);
    await new Promise<void>((ok, no) =>
      req.session.regenerate((e) => (e ? no(e) : ok())),
    );
    req.session.uid = user.id;
    res.json({ signedIn: true });
  });
  api.use(async (req, res, next) => {
    if (req.method === "GET" && req.path.startsWith("/public/")) return next();
    requireThat(req.session.uid, 401, "Sign in to continue.");
    const [user] = await q(
      "select id,name,curator,admin from users where id=$1",
      [uid(req)],
    );
    requireThat(user, 401, "Sign in again.");
    res.locals.user = user;
    if (req.path.startsWith("/admin"))
      requireThat(user.admin, 403, "Administrator access required.");
    if (
      /^\/(discovery|catalog|tracks|mix)|suggest-name$/.test(req.path) ||
      ((req.path === "/cards" || req.path === "/cards/preview") &&
        req.method === "POST")
    )
      searches.take(user.id);
    next();
  });
  api.post("/auth/logout", async (req, res) => {
    empty.parse(req.body);
    await new Promise<void>((ok, no) =>
      req.session.destroy((e) => (e ? no(e) : ok())),
    );
    res.clearCookie("mood.sid").json({ ok: true });
  });
  api.get("/me", async (req, res) => {
    const rows = await q(
      "select coalesce(track,mix::text) target,vote from feedback where owner=$1",
      [uid(req)],
    );
    res.json({
      ...res.locals.user,
      feedback: Object.fromEntries(rows.map((r) => [r.target, r.vote])),
      counts: {
        up: rows.filter((r) => r.vote > 0).length,
        down: rows.filter((r) => r.vote < 0).length,
      },
    });
  });
  api.patch("/me", async (req, res) => {
    const settings = z
      .union([
        z.strictObject({ curator: z.boolean() }),
        z.strictObject({
          currentPassword: z.string().min(8).max(128),
          name: plain(50).refine((s) => !s.includes("@")),
          password: z.string().min(8).max(128).optional(),
        }),
      ])
      .parse(req.body);
    if ("currentPassword" in settings) {
      const [user] = await q("select password from users where id=$1", [
        uid(req),
      ]);
      requireThat(
        await argon2.verify(user.password, settings.currentPassword),
        403,
        "Check the current password.",
      );
      const hash = settings.password
        ? await argon2.hash(settings.password)
        : user.password;
      await db.tx(async (t) => {
        const updated = await t(
          "update users set name=$1,password=$2 where id=$3 and password=$4 returning id",
          [settings.name, hash, uid(req), user.password],
        );
        requireThat(
          updated.length,
          409,
          "Sign in again before changing your profile.",
        );
        if (settings.password)
          await t("delete from auth_sessions where owner=$1 and sid<>$2", [
            uid(req),
            req.sessionID,
          ]);
      });
      res.json({ ok: true });
      return;
    }
    const { curator } = settings;
    await db.tx(async (t) => {
      await t("update users set curator=$1 where id=$2", [curator, uid(req)]);
      if (!curator)
        await t("update collections set token=null where owner=$1", [uid(req)]);
    });
    res.json({ curator });
  });
  api.delete("/me", async (req, res) => {
    confirm.parse(req.body);
    await q("delete from users where id=$1", [uid(req)]);
    searches.reset(uid(req));
    res.clearCookie("mood.sid").json({ ok: true });
  });
  api.get("/catalog/search", async (req, res) => {
    const { term, page } = z
      .strictObject({
        term: z.enum(choices),
        page: z.coerce.number().int().min(0).max(10).default(0),
      })
      .parse(req.query);
    res.json(
      await gateway.read({
        terms: [term],
        page,
        limit: 10,
        market: "demo",
        filters: "",
      }),
    );
  });
  api.get("/tracks/:track", async (req, res) => {
    const [track] = await gateway.read({
      id: trackId.parse(req.params.track),
      page: 0,
      terms: [],
      market: "demo",
      limit: 1,
      filters: "",
    });
    requireThat(track);
    res.json(track);
  });
  api.post("/discovery", async (req, res) => {
    res.json(
      await discovery.start(
        uid(req),
        mood.parse(req.body),
        id.parse(req.get("Idempotency-Key") || randomUUID()),
      ),
    );
  });
  api.post("/discovery/:id/refine", async (req, res) => {
    const body = z
      .strictObject({
        revision: z.number().int().nonnegative(),
        control: delta.optional(),
        message: message.optional(),
      })
      .refine((d) => !!d.control !== !!d.message)
      .parse(req.body);
    if (body.control)
      requireThat(
        Object.keys(body.control).every((k) =>
          [
            "energy",
            "energyDelta",
            "tempo",
            "vocals",
            "yearBefore",
            "familiarity",
          ].includes(k),
        ),
        422,
        "Use the provided controls.",
      );
    res.json(
      await discovery.refine(
        uid(req),
        id.parse(req.params.id),
        body.revision,
        body.control,
        body.message,
      ),
    );
  });
  api.post("/discovery/:id/reset", async (req, res) => {
    const { revision } = z
      .strictObject({ revision: z.number().int().nonnegative() })
      .parse(req.body);
    res.json(
      await discovery.refine(uid(req), id.parse(req.params.id), revision),
    );
  });
  api.get("/mix/today", async (req, res) => {
    res.json(await discovery.today(uid(req)));
  });
  api.get("/favorites", async (req, res) => {
    res.json(
      (
        await q(
          "select data from favorites join tracks on tracks.id=track where owner=$1 order by created desc",
          [uid(req)],
        )
      ).map((r) => r.data),
    );
  });
  api.put("/favorites/:track", async (req, res) => {
    const track = trackId.parse(req.params.track),
      { source } = z.strictObject({ source: context }).parse(req.body),
      owner = uid(req);
    await db.tx(async (t) => {
      await verify(t, owner, track, source);
      if (
        (
          await t(
            "insert into favorites(owner,track) values($1,$2) on conflict do nothing returning track",
            [owner, track],
          )
        ).length
      )
        await activity(t, owner, track, "save", source);
    });
    res.json({ saved: true });
  });
  api.delete("/favorites/:track", async (req, res) => {
    empty.parse(req.body);
    await q("delete from favorites where owner=$1 and track=$2", [
      uid(req),
      trackId.parse(req.params.track),
    ]);
    res.json({ saved: false });
  });
  api.post("/activity", async (req, res) => {
    const { track, source } = z
      .strictObject({ track: trackId, source: context })
      .parse(req.body);
    await db.tx(async (t) => {
      await verify(t, uid(req), track, source);
      const [r] = await t("select data from tracks where id=$1", [track]);
      requireThat(r?.data.previewRef, 422, "No preview available.");
      await activity(t, uid(req), track, "preview", source);
    });
    res.json({ ok: true });
  });
  for (const method of ["put", "delete"] as const)
    api[method]("/feedback/:kind/:target", async (req, res) => {
      const kind = z.enum(["mix", "track"]).parse(req.params.kind),
        target = (kind === "mix" ? id : trackId).parse(req.params.target);
      const { vote, source } = z
        .strictObject({
          vote: z.union([z.literal(1), z.literal(-1)]).optional(),
          source: context,
        })
        .parse(req.body);
      if (kind === "track") await verify(q, uid(req), target, source);
      else
        requireThat(
          (
            await q("select 1 from mixes where owner=$1 and id=$2", [
              uid(req),
              target,
            ])
          ).length,
        );
      if (method === "delete")
        await q(`delete from feedback where owner=$1 and ${kind}=$2`, [
          uid(req),
          target,
        ]);
      else {
        requireThat(vote, 422, "Select up or down.");
        await q(
          `insert into feedback(owner,${kind},vote) values($1,$2,$3) on conflict(owner,${kind}) do update set vote=$3`,
          [uid(req), target, vote],
        );
      }
      res.json({ ok: true });
    });
  const historySql = `select m.id,m.input,m.created,d.result,coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'track',track) order by created) from activities where mood=m.id),'[]') events from moods m join discoveries d using(id) where m.owner=$1`;
  api.get("/history", async (req, res) => {
    const { tag, from, to, page } = z
      .strictObject({
        tag: z.enum(choices).optional(),
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
        page: z.coerce.number().int().min(0).max(10000).default(0),
      })
      .parse(req.query);
    requireThat(!from || !to || from <= to, 422, "Check the date range.");
    res.json(
      await q(
        historySql +
          ` and ($2::text is null or (m.original->'tags') ? $2) and ($3::date is null or m.created >= $3::date) and ($4::date is null or m.created < $4::date + 1) order by m.created desc,m.id limit 10 offset $5`,
        [uid(req), tag ?? null, from ?? null, to ?? null, page * 10],
      ),
    );
  });
  api.get("/history/insights", async (req, res) => {
    res.json(
      await q(
        "select to_char(date_trunc('week',created at time zone 'UTC'),'YYYY-MM-DD') as week,tag,count(*)::int as total from moods cross join lateral jsonb_array_elements_text(original->'tags') tag where owner=$1 group by week,tag order by week desc,total desc,tag limit 80",
        [uid(req)],
      ),
    );
  });
  api.get("/history/:id", async (req, res) => {
    const [row] = await q(historySql + " and m.id=$2", [
      uid(req),
      id.parse(req.params.id),
    ]);
    requireThat(row);
    res.json(row);
  });
  api.delete(["/history", "/history/:id"], async (req, res) => {
    confirm.parse(req.body);
    const target = (req.params as { id?: string }).id;
    const deleted = await q(
      "delete from moods where owner=$1 and ($2::uuid is null or id=$2) returning id",
      [uid(req), target ? id.parse(target) : null],
    );
    requireThat(!target || deleted.length);
    delete req.session.cardDraft;
    res.json({ deleted: deleted.length });
  });
  collections(api, db, ai);
  sharing(api, db, ai);
  social(api, db, c.APP_ENV);
  api.get("/admin/usage", async (_req, res) => {
    res.json(await metrics(db, c.PRICE_PER_MILLION));
  });
  app.use(() => {
    throw new Failure(404, "This page is unavailable.");
  });
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    const status =
      err instanceof Failure
        ? err.status
        : err instanceof z.ZodError
          ? 422
          : err.status === 413
            ? 413
            : err.status === 400
              ? 400
              : 500;
    const message =
      err instanceof Failure
        ? err.message
        : status === 500
          ? "Unable to complete this request. Please retry."
          : "Check your input and try again.";

    if (err.retryAfter) res.set("Retry-After", String(err.retryAfter));
    res
      .status(status)
      .json({ code: "E" + status, message, requestId: res.locals.requestId });
  };
  app.use(errors);
  return { app, model, adapter, discovery };
}
