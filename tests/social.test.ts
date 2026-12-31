import { randomUUID } from "node:crypto";
import { expect, test, beforeAll, afterAll } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { connect, migrate, type Store } from "../db";
import { seed, demoPassword } from "../db/seed";
import { createApp } from "../apps/api/app";
import { config } from "../apps/api/config";
import type { Social } from "@mood/contracts";
let db: Store, service: Awaited<ReturnType<typeof createApp>>;
const client = () => request.agent(service.app).set("X-Mood-Request", "1");
type Client = ReturnType<typeof client>;
let a: Client, b: Client, other: Client, A: string, B: string;
const snapshot = async (c: Client) =>
  (await c.get("/api/social").expect(200)).body as Social;
const alerts = async (c: Client) =>
  (await c.get("/api/social/alerts").expect(200)).body;
const post = "/api/social/posts",
  react = "/api/social/react",
  chat = "/api/social/chats/";
const settings = {
  alias: "Public alias",
  accent: "rose",
  bio: "",
  vibe: "",
  pin: null,
  genres: ["Indie"],
  listed: true,
  requests: true,
};
beforeAll(async () => {
  db = await connect();
  await migrate(db);
  await migrate(db);
  await seed(db);
  await seed(db);
  service = await createApp(db, config({ APP_ENV: "test" }));
  [a, b, other] = [client(), client(), client()];
  for (const [c, role] of [
    [a, "listener"],
    [b, "curator"],
    [other, "admin"],
  ] as const)
    await c
      .post("/api/auth/login")
      .send({ email: role + "@demo.test", password: demoPassword })
      .expect(200);
  A = (await snapshot(a)).me.id;
  B = (await snapshot(b)).me.id;
});
afterAll(async () => {
  await db.close();
});
test("private accounts, actor visibility, profile fields and resized local-only pictures", async () => {
  await client().get("/api/social").expect(401);
  expect((await snapshot(other)).me.listed).toBe(false);
  const s = await snapshot(a);
  expect(s.people.map((p) => p.id)).toEqual([B]);
  expect(s.posts).toHaveLength(2);
  expect(JSON.stringify(s.people)).not.toMatch(/@|password|favorites|history/);
  await other
    .post(post)
    .send({ kind: "pick", track: "fixture:01", caption: "hello" })
    .expect(403);
  await a
    .put("/api/social/profile")
    .send({ ...settings, pro: true })
    .expect(422);
  await a
    .put("/api/social/profile")
    .send({ ...settings, photo: "data:image/png;base64,YQ==" })
    .expect(422);
  expect((await snapshot(a)).me.alias).toBe(s.me.alias);
  const pic = await sharp({
    create: { width: 480, height: 230, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  await a
    .put("/api/social/profile")
    .send({
      ...settings,
      listed: false,
      photo: "data:image/png;base64," + pic.toString("base64"),
    })
    .expect(200);
  expect((await snapshot(b)).people).toHaveLength(0);
  await a.put("/api/social/profile").send(settings).expect(200);
  const src = (await snapshot(b)).people[0].photo!;
  expect(src).toMatch(/^data:image\/webp/);
  expect(
    (await sharp(Buffer.from(src.split(",")[1], "base64")).metadata()).width,
  ).toEqual(192);
  await a
    .put("/api/social/profile")
    .send({ ...settings, photo: null })
    .expect(200);
  expect((await snapshot(b)).people[0].photo).toBeNull();
});
test("likes are unique, reversible, private to the recipient and expire with stories", async () => {
  const {
    body: { id },
  } = await a
    .post(post)
    .send({ track: "fixture:38", kind: "story", caption: "evening" })
    .expect(201);
  const key = "pick:" + id;
  const save = "/api/favorites/fixture:38";
  await b.put(save).send({}).expect(200);
  expect((await alerts(a)).events).toHaveLength(0);
  await b.delete(save).send({}).expect(200);
  await a.put(react).send({ key, symbol: "❤️" }).expect(422);
  for (const symbol of ["❤️", "❤️", "🔥"])
    await b.put(react).send({ key, symbol }).expect(200);
  expect((await snapshot(b)).likes[key].counts).toEqual({ "🔥": 1 });
  const inbox = await alerts(a);
  expect(inbox.events).toHaveLength(1);
  expect(inbox.unread).toBe(1);
  expect((await alerts(other)).unread).toBe(0);
  await b
    .put("/api/social/alerts")
    .send({ event: inbox.events[0].id })
    .expect(200);
  expect((await alerts(a)).unread).toBe(1);
  await a.put("/api/social/alerts").send({ event: null }).expect(200);
  expect((await alerts(a)).unread).toBe(0);
  await b.put(react).send({ key, symbol: null }).expect(200);
  expect((await alerts(a)).events).toHaveLength(0);
  await b.put(react).send({ key, symbol: "💎" }).expect(200);
  await db.q(
    "update social_posts set created=now()-interval '25 hours' where id=$1",
    [id],
  );
  expect((await alerts(a)).events).toHaveLength(0);
  await b.put(react).send({ key, symbol: "💎" }).expect(404);
  await b.put(save).send({}).expect(404);
  await b
    .delete(post + "/" + id)
    .send({})
    .expect(404);
});
test("muting alerts keeps reaction totals and follows, and hiding an account removes sent interactions", async () => {
  const me = (await snapshot(a)).me;
  const key =
    "pick:" + (await snapshot(a)).posts.find((p) => p.owner === A)!.id;
  await a
    .put("/api/social/preferences")
    .send({ quiet: true, muted: ["like"] })
    .expect(200);
  await b.put(react).send({ key, symbol: "🌙" }).expect(200);
  expect((await alerts(a)).events).toHaveLength(0);
  expect((await alerts(a)).quiet).toBe(true);
  expect((await snapshot(a)).likes[key].counts).toEqual({ "🌙": 1 });
  await b
    .put("/api/social/follow/" + A)
    .send({ follow: true })
    .expect(200);
  expect((await alerts(a)).events[0].kind).toBe("follow");
  expect((await snapshot(a)).me.followers).toBe(me.followers + 1);
  await a
    .put("/api/social/preferences")
    .send({ quiet: false, muted: [] })
    .expect(200);
  expect((await alerts(a)).unread).toBe(1);
  await b
    .put("/api/social/profile")
    .send({ ...settings, listed: false })
    .expect(200);
  expect((await snapshot(a)).me.followers).toBe(me.followers);
  expect((await alerts(a)).events).toHaveLength(0);
  await b
    .put("/api/social/profile")
    .send({ ...settings, alias: "Nika" })
    .expect(200);
});
test("a reaction requires a live share and track membership, revocation hides its alerts", async () => {
  const [{ token }] = await db.q(
    "update collections set token=replace(gen_random_uuid()::text,'-','') where owner=$1 returning token",
    [B],
  );
  const key = "set:" + token + ":fixture:01";
  await a
    .put(react)
    .send({ key: key.slice(0, -2) + "40", symbol: "❤️" })
    .expect(404);
  await a.put(react).send({ key, symbol: "❤️" }).expect(200);
  expect((await alerts(b)).events[0].label).toBe("After Rain");
  await db.q("update collections set token=null where owner=$1", [B]);
  expect((await alerts(b)).events).toHaveLength(0);
  await a.put(react).send({ key, symbol: "❤️" }).expect(404);
});
test("requests cannot be self-approved or bypassed, accepted letters have scoped unread counts", async () => {
  const msg = { song: "fixture:38", body: "سلام 🎧", clientId: randomUUID() };
  await a
    .post(chat + B)
    .send({ intro: "fixture:02" })
    .expect(201);
  await b
    .post(chat + A)
    .send({})
    .expect(409);
  await a
    .put(chat + B)
    .send({ action: "accept" })
    .expect(403);
  await a
    .post(chat + B + "/messages")
    .send(msg)
    .expect(403);
  await b
    .put(chat + A)
    .send({ action: "accept" })
    .expect(200);
  await other.get(chat + A).expect(403);
  for (let i = 0; i < 2; i++)
    await a
      .post(chat + B + "/messages")
      .send(msg)
      .expect(201);
  expect((await alerts(b)).messages).toBe(1);
  expect((await snapshot(a)).usage).toEqual({ messages: 1, requests: 1 });
  const { body } = await b.get(chat + A).expect(200);
  expect(body[0].body).toBe(msg.body);
  await other.put("/api/favorites/fixture:38").send({}).expect(404);
  await b.put("/api/favorites/fixture:38").send({}).expect(200);
  expect(
    (await alerts(a)).events.some((e: { kind: string }) => e.kind === "like"),
  ).toBe(false);
  await b
    .put(chat + A + "/read")
    .send({ through: body[0].id })
    .expect(200);
  expect((await alerts(b)).messages).toBe(0);
});
test("Guess My Mood hides answers, accepts a single guess from the other participant and counts each turn once", async () => {
  const to = chat + B + "/messages",
    back = chat + A + "/messages";
  const round = {
    song: "fixture:11",
    clientId: randomUUID(),
    challenge: { second: "fixture:13", third: "fixture:33", mood: "🥰" },
  };
  await a
    .post(to)
    .send({ ...round, song: "fixture:13" })
    .expect(422);
  await a.post(to).send(round).expect(201);
  const {
    body: { id },
  } = await a.post(to).send(round).expect(201);
  const guess = { clientId: randomUUID(), guess: { round: id, mood: "🌧️" } };
  expect((await a.get(chat + B).expect(200)).body.at(-1).challenge.mood).toBe(
    "🥰",
  );
  const hidden = await b.get(chat + A).expect(200);
  expect(hidden.body.at(-1).challenge).toEqual({
    second: "fixture:13",
    third: "fixture:33",
    mood: null,
    guess: null,
  });
  expect(hidden.text).not.toContain("🥰");
  await a.post(to).send(guess).expect(409);
  await other.post(back).send(guess).expect(403);
  await b.post(back).send(guess).expect(201);
  await b.post(back).send(guess).expect(201);
  await b
    .post(back)
    .send({ ...guess, clientId: randomUUID() })
    .expect(409);
  const seen = (await b.get(chat + A).expect(200)).body;
  expect(seen.at(-2).challenge).toMatchObject({ mood: "🥰", guess: "🌧️" });
  expect(seen.at(-1).isGuess).toBe(true);
  expect((await snapshot(a)).usage.messages).toBe(2);
  expect((await snapshot(b)).usage.messages).toBe(1);
  const secret = await a
    .post(to)
    .send({
      ...round,
      clientId: randomUUID(),
      challenge: { ...round.challenge, reveal: false },
    })
    .expect(201);
  await b
    .post(back)
    .send({
      clientId: randomUUID(),
      guess: { round: secret.body.id, mood: "😌" },
    })
    .expect(201);
  expect(
    (await b.get(chat + A).expect(200)).body.at(-2).challenge,
  ).toMatchObject({ mood: null, guess: "😌" });
});
test("server enforces daily usage atomically, plan switch preserves usage, blocking and reports protect privacy", async () => {
  await db.q("update social_usage set messages=49,requests=3 where owner=$1", [
    A,
  ]);
  const send = () =>
    a
      .post(chat + B + "/messages")
      .send({ body: "last", clientId: randomUUID() });
  expect(
    (await Promise.all([send(), send()])).map((r) => r.status).sort(),
  ).toEqual([201, 429]);
  await a.put("/api/social/plan").send({ pro: true }).expect(200);
  await send().expect(201);
  await a.put("/api/social/plan").send({ pro: false }).expect(200);
  await send().expect(429);
  await b
    .post("/api/social/report/" + A)
    .send({ reason: "Spam" })
    .expect(200);
  await a.get("/api/admin/social-reports").expect(403);
  const reports = (await other.get("/api/admin/social-reports").expect(200))
    .body;
  expect(reports).toHaveLength(1);
  expect(JSON.stringify(reports)).not.toContain("سلام");
  await b
    .put("/api/social/block/" + A)
    .send({ block: true })
    .expect(200);
  await a.get(chat + B).expect(403);
  await a
    .post(chat + B)
    .send({})
    .expect(404);
  expect((await snapshot(a)).people).toHaveLength(0);
  expect((await alerts(b)).unread).toBe(0);
  await b
    .put("/api/social/block/" + A)
    .send({ block: false })
    .expect(200);
  await a
    .post(chat + B)
    .send({})
    .expect(429);
  await a.put("/api/social/plan").send({ pro: true }).expect(200);
  await a
    .post(chat + B)
    .send({})
    .expect(201);
  await b
    .put(chat + A)
    .send({ action: "decline" })
    .expect(200);
  expect((await snapshot(a)).people[0].requests).toBe(false);
  expect((await snapshot(b)).people[0].requests).toBe(true);
  await a
    .post(chat + B)
    .send({})
    .expect(409);
  await a
    .put("/api/social/profile")
    .send({ ...settings, listed: false })
    .expect(200);
  expect((await snapshot(b)).people).toHaveLength(0);
});
