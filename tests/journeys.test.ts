import { test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { connect, migrate, type Store } from "../db";
import { seed, demoPassword } from "../db/seed";
import { createApp } from "../apps/api/app";
import { config } from "../apps/api/config";
import { redisCache, type Cache } from "../apps/api/catalog";
import type { Result, Track } from "@mood/contracts";
let db: Store,
  service: Awaited<ReturnType<typeof createApp>>,
  cache: Cache | undefined;
const client = () => request.agent(service.app).set("X-Mood-Request", "1");
type Client = ReturnType<typeof client>;
let a: Client, b: Client, admin: Client, guest: Client;
const login = (c: Client, name: string) =>
  c
    .post("/api/auth/login")
    .send({ email: name + "@demo.test", password: demoPassword })
    .expect(200);
const sample = {
  text: "Rainy Sunday, a bit nostalgic PRIVATE MARKER",
  tags: ["calm"],
  emoji: ["🌧️"],
};
const start = async (c: Client, key = randomUUID()) =>
  (
    await c
      .post("/api/discovery")
      .set("Idempotency-Key", key)
      .send(sample)
      .expect(200)
  ).body as Result;
const source = (r: Result) => ({ mood: r.id, revision: r.revision });
const favorite = (r: Result) => "/api/favorites/" + r.items[0].id;
const order = (r: Result) => r.items.map((t) => t.id);
beforeAll(async () => {
  db = await connect(process.env.TEST_DATABASE_URL);
  await migrate(db);
  await migrate(db);
  await seed(db);
  await seed(db);
  if (process.env.TEST_REDIS_URL)
    cache = await redisCache(process.env.TEST_REDIS_URL);
  service = await createApp(
    db,
    config({
      APP_ENV: "test",
      SEARCH_LIMIT_PER_MINUTE: "300",
      LLM_TIMEOUT_MS: "50",
    }),
    cache,
  );
  a = client();
  b = client();
  admin = client();
  guest = client();
  await login(b, "curator");
  await login(admin, "admin");
});
afterAll(async () => {
  await cache?.close?.();
  await db.close();
});
test("seed, session, validation and CSRF boundaries", async () => {
  expect((await db.q("select * from users")).length).toBe(3);
  await guest.get("/api/health").expect(200);
  await guest.get("/api/me").expect(401);
  await request(service.app).post("/api/auth/register").send({}).expect(403);
  await guest
    .post("/api/auth/register")
    .send({ email: "bad", password: "tiny" })
    .expect(422);
  await guest
    .post("/api/auth/register")
    .send({ email: "a@b.com", password: "12345678", admin: true })
    .expect(422);
  const bad = (email: string) =>
    guest.post("/api/auth/login").send({ email, password: "incorrect" });
  expect((await bad("none@example.com")).body.message).toBe(
    (await bad("admin@demo.test")).body.message,
  );
  for (let i = 0; i < 5; i++) await bad("none@example.com").expect(401);
  await bad("none@example.com").expect(429);
});
test("journey 1 · register, discover, idempotent save, reload and sign back in", async () => {
  const user = { email: "new@demo.test", password: demoPassword };
  await a.post("/api/auth/register").send(user).expect(201);
  await a
    .post("/api/auth/register")
    .send({ ...user, email: user.email.toUpperCase() })
    .expect(409);
  await login(a, "new");
  expect((await a.get("/api/me")).body).toMatchObject({
    admin: false,
    curator: false,
  });
  const key = randomUUID(),
    r = await start(a, key);
  expect((await start(a, key)).id).toBe(r.id);
  expect(r.profile.energy).toBe(0.3);
  expect(r.items).toHaveLength(10);
  expect(r.items.every((t) => t.reason && t.title && t.source)).toBe(true);
  for (let n = 0; n < 2; n++)
    await a
      .put(favorite(r))
      .send({ source: source(r) })
      .expect(200);
  expect((await a.get("/api/favorites")).body).toHaveLength(1);
  await a.post("/api/auth/logout").send({}).expect(200);
  await a.get("/api/me").expect(401);
  await login(a, "new");
  expect((await a.get("/api/favorites")).body[0].id).toBe(r.items[0].id);
  expect((await b.get("/api/favorites")).body).toEqual([]);
  expect((await a.get("/api/history")).body[0].events).toHaveLength(1);
});
test("journey 2 · revision checks, clarification, controls, cumulative chat, reset", async () => {
  const r = await start(a),
    path = "/api/discovery/" + r.id;
  const follow = async (body: object) =>
    (
      await a
        .post(path + "/refine")
        .send(body)
        .expect(200)
    ).body;
  await b
    .post(path + "/reset")
    .send({ revision: 0 })
    .expect(404);
  const one = await follow({ revision: 0, message: "more upbeat" });
  expect(one.profile.energy).toBe(0.5);
  const two = await follow({
    revision: 1,
    message: "less vocals and older songs",
  });
  expect(two.profile).toMatchObject({
    energy: 0.5,
    yearBefore: 2000,
    vocals: "reduced",
    tags: expect.arrayContaining(["nostalgic"]),
  });
  expect(order(two)).not.toEqual(order(r));
  const three = await follow({ revision: 2, message: "maybe?" });
  expect(three.clarify).toBeTruthy();
  expect(three.revision).toBe(2);
  expect(three.items).toEqual(two.items);
  await a
    .post(path + "/refine")
    .send({ revision: 1, message: "faster" })
    .expect(409);
  await follow({ revision: 2, control: { energy: 0.95, tempo: "fast" } });
  const reset = await a
    .post(path + "/reset")
    .send({ revision: 3 })
    .expect(200);
  expect(reset.body.profile).toEqual(r.profile);
});
async function publish() {
  const r = await start(a);
  const cid = (
    await a
      .post("/api/collections")
      .send({ name: "Morning", tags: ["calm"] })
      .expect(201)
  ).body.id;
  const base = "/api/collections/" + cid;
  await b
    .patch(base)
    .send({ name: "Not mine", tags: ["sad"] })
    .expect(404);
  for (const t of r.items.slice(0, 2))
    await a
      .put(base + "/tracks/" + t.id)
      .send({ source: source(r) })
      .expect(200);
  const tracks = order(r).slice(0, 2).reverse();
  await a
    .put(base + "/order")
    .send({ tracks: [tracks[0]] })
    .expect(409);
  await a
    .put(base + "/order")
    .send({ tracks })
    .expect(200);
  expect(order((await a.get(base)).body)).toEqual(tracks);
  const suggestion = (
    await a
      .post(base + "/suggest-name")
      .send({})
      .expect(200)
  ).body;
  await a
    .patch(base)
    .send({ name: suggestion.title, description: "Edited", tags: ["calm"] })
    .expect(200);
  if (!(await a.get("/api/me")).body.curator)
    await a
      .post(base + "/publication")
      .send({ confirm: true })
      .expect(403);
  await a.patch("/api/me").send({ curator: true }).expect(200);
  const token = (
    await a
      .post(base + "/publication")
      .send({ confirm: true })
      .expect(200)
  ).body.token;
  return { base, cid, url: "/api/public/collections/" + token };
}
test("journey 3 · reorder, publish, guest, follow, edit, revoke, curator off", async () => {
  const { base, cid, url } = await publish();
  const visible = (await guest.get(url).expect(200)).body;
  expect(visible.provenance.title).toContain("AI");
  expect(JSON.stringify(visible)).not.toMatch(
    /PRIVATE MARKER|owner|@demo|request_key/,
  );
  await b
    .put("/api/following/" + cid)
    .send({})
    .expect(200);
  await a
    .patch(base)
    .send({ name: "Changed", tags: ["happy"] })
    .expect(200);
  expect((await b.get("/api/following")).body[0].name).toBe("Changed");
  await a
    .delete(base + "/publication")
    .send({})
    .expect(200);
  await guest.get(url).expect(404);
  const next = (await a.post(base + "/publication").send({ confirm: true }))
    .body.token;
  expect(url.endsWith(next)).toBe(false);
  await a.patch("/api/me").send({ curator: false });
  await guest.get("/api/public/collections/" + next).expect(404);
  expect((await b.get("/api/following")).body[0].unavailable).toBe(true);
});
test.each(["dismiss", "hide", "delete"])(
  "journey 4 · duplicate report and admin %s",
  async (action) => {
    const { base, url } = await publish();
    const report = () => b.post(base + "/reports").send({ reason: "Spam" });
    const rid = (await report().expect(201)).body.id;
    await report().expect(409);
    const path = "/api/admin/reports/" + rid;
    await b.get(path).expect(403);
    await a.get("/api/admin/usage").expect(403);
    expect((await admin.get(path)).body.content.items).toHaveLength(2);
    await admin
      .post(path + "/decision")
      .send({ action })
      .expect(200);
    await admin
      .post(path + "/decision")
      .send({ action })
      .expect(409);
    await guest.get(url).expect(action === "dismiss" ? 200 : 404);
    expect((await a.get(base)).body.moderation).toBe(
      action === "hide" ? "hidden" : action === "delete" ? "deleted" : "active",
    );
    const event = (
      await db.q("select id from moderation_events where target=$1", [
        base.split("/").at(-1),
      ])
    )[0];
    expect(event).toBeDefined();
    await db.q("update moderation_events set reason='changed' where id=$1", [
      event.id,
    ]);
    expect(
      (
        await db.q("select reason from moderation_events where id=$1", [
          event.id,
        ])
      )[0].reason,
    ).toBe("Spam");
    if (action === "hide")
      await a
        .post(base + "/publication")
        .send({ confirm: true })
        .expect(403);
  },
);
test("journey 5 · owner-only history, prompts, metrics and public fields", async () => {
  const r = await start(a);
  for (const c of [b, admin]) await c.get("/api/history/" + r.id).expect(404);
  await a.get("/api/history?tag=calm&from=2000-01-01").expect(200);
  const usage = (await admin.get("/api/admin/usage").expect(200)).body;
  expect(usage.totals.models).toBeGreaterThan(0);
  expect(
    JSON.stringify([
      usage,
      service.model.calls,
      await db.q("select * from usage_log"),
      (await admin.get("/api/admin/reports")).body,
    ]),
  ).not.toMatch(/PRIVATE MARKER|@demo.test|request_key|password/);
});
test("journey 6 · offline and malformed models use verified fallback with working library", async () => {
  for (const mode of ["malformed", "outage", "timeout", "foreign"]) {
    service.model.failure = mode;
    service.model.calls = [];
    const r = await start(a);
    expect(r.fallback).toBe(true);
    expect(r.items).toHaveLength(10);
    expect(
      r.items.every(
        (t) => t.id.startsWith("fixture:") && !t.reason.includes("Fake"),
      ),
    ).toBe(true);
    expect(service.model.calls.filter((t) => t.task === "rank")).toHaveLength(
      2,
    );
    await a
      .put(favorite(r))
      .send({ source: source(r) })
      .expect(200);
    await a.get("/api/history").expect(200);
    await a.get("/api/collections").expect(200);
  }
  service.model.failure = "none";
});
test("cache hit across equivalent requests and detail lookups", async () => {
  for (const url of [
    "/api/catalog/search?term=calm",
    "/api/tracks/fixture:01",
  ]) {
    await a.get(url).expect(200);
    const before = service.adapter.calls;
    await a.get(url).expect(200);
    expect(service.adapter.calls).toBe(before);
  }
});
test("daily mix is stable per user/day, cold start, concurrent access and rollover", async () => {
  const c = client();
  await c
    .post("/api/auth/register")
    .send({ email: "cold@demo.test", password: demoPassword });
  await login(c, "cold");
  const owner = (await c.get("/api/me")).body.id;
  const now = new Date("2026-12-24T08:00Z");
  const [x, y] = await Promise.all([
    service.discovery.today(owner, now),
    service.discovery.today(owner, now),
  ]);
  expect(x.id).toBe(y.id);
  expect(x.profile.tags).toContain("energetic");
  expect((await c.get("/api/history")).body).toEqual([]);
  await start(c);
  expect((await service.discovery.today(owner, now)).id).toBe(x.id);
  const tomorrow = await service.discovery.today(
    owner,
    new Date("2026-12-25T08:00Z"),
  );
  expect(tomorrow.id).not.toBe(x.id);
  expect(tomorrow.profile.tags).toContain("nostalgic");
  await c.delete("/api/me").send({ confirm: true }).expect(200);
  await c.get("/api/me").expect(401);
});
test("card consent, fallback, guest read and revocation", async () => {
  await a.patch("/api/me").send({ curator: false });
  const r = await start(a),
    data = { ...source(r), tracks: order(r).slice(0, 2), confirm: true };
  for (const tracks of [[], order(r).slice(0, 6), [order(r)[0], order(r)[0]]])
    await a
      .post("/api/cards")
      .send({ ...data, tracks })
      .expect(422);
  await a
    .post("/api/cards")
    .send({ ...data, shareText: true })
    .expect(422);
  service.model.failure = "malformed";
  const card = (await a.post("/api/cards").send(data).expect(201)).body;
  service.model.failure = "none";
  const url = "/api/public/cards/" + card.token;
  const visible = await guest.get(url).expect(200);
  expect(visible.body.provenance).toBe("Template");
  expect(visible.text).not.toMatch(/PRIVATE MARKER|owner|email|history/);
  await b
    .delete("/api/cards/" + card.id)
    .send({ confirm: true })
    .expect(404);
  await a
    .delete("/api/cards/" + card.id)
    .send({ confirm: true })
    .expect(200);
  await guest.get(url).expect(404);
  const opt = (
    await a
      .post("/api/cards")
      .send({ ...data, shareText: true, confirmPrivate: true })
      .expect(201)
  ).body;
  expect(
    (await guest.get("/api/public/cards/" + opt.token)).body.shared.text,
  ).toBe(sample.text);
});
test("feedback, New exclusions, Familiar boost, history cleanup keeps saves", async () => {
  const r = await start(a),
    track = r.items.find((t) => t.previewRef)!;
  await a
    .post("/api/activity")
    .send({ source: source(r), track: track.id })
    .expect(200);
  await a
    .put("/api/feedback/track/" + r.items[0].id)
    .send({ vote: -1, source: source(r) })
    .expect(200);
  const next = await start(a);
  expect(next.items[0].id).not.toBe(r.items[0].id);
  const refine = (revision: number, familiarity: string) =>
    a
      .post("/api/discovery/" + r.id + "/refine")
      .send({ revision, control: { familiarity } })
      .expect(200);
  const fresh = (await refine(0, "new")).body;
  expect(order(fresh)).not.toContain(track.id);
  const saves = (await a.get("/api/favorites")).body;
  for (const t of saves as Track[]) expect(order(fresh)).not.toContain(t.id);
  const familiar = (await refine(1, "familiar")).body;
  expect(order(familiar)).toContain(track.id);
  await a
    .delete("/api/history/" + r.id)
    .send({ confirm: true })
    .expect(200);
  await a.get("/api/history/" + r.id).expect(404);
  expect((await a.get("/api/favorites")).body).toEqual(saves);
});
