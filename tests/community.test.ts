import { expect, test, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { connect, migrate, type Store } from "../db";
import { createApp } from "../apps/api/app";
import { config } from "../apps/api/config";
import { seed, demoPassword } from "../db/seed";
import type { CircleData, Social } from "@mood/contracts";
let db: Store, service: Awaited<ReturnType<typeof createApp>>;
const agent = () => request.agent(service.app).set("X-Mood-Request", "1");
type Client = ReturnType<typeof agent>;
let a: Client, b: Client, c: Client;
const root = "/api/social",
  clubs = root + "/clubs",
  sec = root + "/secrets";
const read = async (client: Client) =>
  (await client.get(clubs).expect(200)).body as CircleData;
const profile = async (client: Client) =>
  (await client.get(root).expect(200)).body as Social;
const create = async (mode: string) =>
  (await a.post(clubs).send({ title: "Late night", mode }).expect(201)).body;
const invite = async (client: Client, token: string) =>
  client
    .post(clubs + "/join")
    .send({ invite: token })
    .expect(200);
beforeAll(async () => {
  db = await connect();
  await migrate(db);
  await seed(db);
  service = await createApp(db, config({ APP_ENV: "test" }));
  [a, b, c] = [agent(), agent(), agent()];
  for (const [user, role] of [
    [a, "listener"],
    [b, "curator"],
    [c, "admin"],
  ] as const)
    await user
      .post("/api/auth/login")
      .send({ email: role + "@demo.test", password: demoPassword })
      .expect(200);
  await c.get(clubs).expect(403);
  await c
    .put(root + "/profile")
    .send({
      alias: "Roya",
      bio: "",
      accent: "rose",
      genres: [],
      vibe: "",
      pin: null,
      listed: true,
      requests: true,
    })
    .expect(200);
});
afterAll(async () => {
  await db.close();
});
test("an invite grants group access only, removal and leaving revoke content", async () => {
  const r = await create("room"),
    url = clubs + "/" + r.id;
  const add = {
    action: "add",
    track: "fixture:02",
    note: "Tea break",
    credit: true,
  };
  await b.put(url).send(add).expect(404);
  await invite(b, r.invite);
  await b.put(url).send(add).expect(200);
  await a.put(url).send({ action: "rotate" }).expect(200);
  await c
    .post(clubs + "/join")
    .send({ invite: r.invite })
    .expect(404);
  const item = (await read(a)).circles[0].entries[0];
  expect(item.alias).toBe("Nika");
  const reply = { action: "reply", entry: item.id, body: "After class" };
  await c.put(url).send(reply).expect(404);
  await a.put(url).send(reply).expect(200);
  const comment = (await read(b)).circles[0].entries[0].replies[0];
  expect(comment.body).toBe(reply.body);
  await b.put(url).send({ action: "erase", reply: comment.id }).expect(404);
  await a.put(url).send({ action: "erase", reply: comment.id }).expect(200);
  await a.put(url).send({ action: "vote", entry: item.id }).expect(200);
  expect((await read(b)).circles[0].entries[0].votes).toBe(1);
  await b.put(url).send({ action: "close" }).expect(403);
  await a.put(url).send({ action: "remove", entry: item.id }).expect(200);
  expect((await read(a)).circles[0].entries).toEqual([]);
  await b.put(url).send({ action: "leave" }).expect(200);
  expect((await read(b)).circles).toEqual([]);
  await b.put(url).send(add).expect(404);
});
test("pass a separate record across three accounts, one song per account", async () => {
  const r = await create("relay"),
    url = clubs + "/" + r.id;
  for (const [i, client] of [a, b, c].entries()) {
    if (i) await invite(client, r.invite);
    await client
      .put(url)
      .send({ action: "add", track: "fixture:0" + (1 + i) })
      .expect(200);
    await client
      .put(url)
      .send({ action: "add", track: "fixture:08" })
      .expect(409);
  }
  const group = (await read(c)).circles[0];
  expect(group.entries).toHaveLength(3);
  expect(group.entries[0].alias).toBeNull();
  expect(group.invite).toBe(r.invite);
});
test("blind battle hides scores and entrant names until the host closes, entries cannot vote", async () => {
  const r = await create("battle"),
    url = clubs + "/" + r.id;
  await invite(b, r.invite);
  await invite(c, r.invite);
  await a
    .put(url)
    .send({ action: "add", track: "fixture:11", credit: true })
    .expect(200);
  await b
    .put(url)
    .send({ action: "add", track: "fixture:22", credit: true })
    .expect(200);
  const entry = (await read(c)).circles[0].entries[0];
  expect(entry.alias).toBeNull();
  expect(entry.votes).toBeNull();
  const vote = { action: "vote", entry: entry.id };
  await a.put(url).send(vote).expect(403);
  await c.put(url).send(vote).expect(200);
  await a.put(url).send({ action: "close" }).expect(200);
  const item = (await read(c)).circles[0].entries[0];
  expect(item.votes).toBe(1);
  expect(["Aria", "Nika"]).toContain(item.alias);
  await c.put(url).send(vote).expect(409);
});
test("one private reply, two-way reveal, anonymous blocking and reporting", async () => {
  const {
    body: { id },
  } = await a.post(sec).send({ mood: "happy" }).expect(201);
  const path = sec + "/" + id;
  expect((await read(b)).secrets[0]).not.toHaveProperty("author");
  await a.put(path).send({ action: "answer", track: "fixture:22" }).expect(403);
  await b.put(path).send({ action: "answer", track: "fixture:22" }).expect(200);
  expect((await read(c)).secrets).toEqual([]);
  await a.put(path).send({ action: "thanks" }).expect(200);
  await a.put(path).send({ action: "reveal" }).expect(200);
  expect((await read(b)).secrets[0]).toMatchObject({
    alias: null,
    thanks: true,
  });
  await b.put(path).send({ action: "reveal" }).expect(200);
  expect((await read(a)).secrets[0].alias).toBe("Nika");
  await b.put(path).send({ action: "report" }).expect(200);
  await b.put(path).send({ action: "block" }).expect(200);
  expect((await read(b)).secrets).toEqual([]);
  expect((await read(a)).secrets).toEqual([]);
});
test("wall and voluntary passport picks revoke, and private duet feedback requires an accepted chat", async () => {
  const key = (await profile(b)).me.id,
    other = (await profile(a)).me.id;
  const {
    body: { id },
  } = await a
    .post(root + "/wall")
    .send({
      region: "Shiraz",
      caption: "Late spring",
      tracks: ["fixture:22", "fixture:34"],
    })
    .expect(201);
  expect(
    (await profile(b)).posts.find((p) => p.id === id)?.tracks,
  ).toHaveLength(2);
  await a
    .delete(root + "/posts/" + id)
    .send({})
    .expect(200);
  expect((await profile(b)).posts.find((p) => p.id === id)).toBeUndefined();
  const vote = { track: "fixture:22", vote: "up" };
  await a
    .put(root + "/duet/" + key)
    .send(vote)
    .expect(403);
  await a
    .post(root + "/chats/" + key)
    .send({})
    .expect(201);
  await b
    .put(root + "/chats/" + other)
    .send({ action: "accept" })
    .expect(200);
  await a
    .put(root + "/duet/" + key)
    .send(vote)
    .expect(200);
  expect((await c.get(root + "/duet/" + key)).body).toEqual([]);
  expect((await b.get(root + "/duet/" + other)).body[0]).toMatchObject({
    score: 1,
    mine: 0,
  });
  const { body: wall } = await a
    .post(root + "/wall")
    .send({ tracks: ["fixture:01"], region: "Tokyo", caption: "Morning" })
    .expect(201);
  const path = root + "/wall/" + wall.id;
  const suggest = { action: "suggest", track: "fixture:19" };
  await c.put(path).send(suggest).expect(403);
  await b.put(path).send(suggest).expect(200);
  const pick = (await profile(a)).posts.find((p) => p.id === wall.id)!;
  expect(pick.tracks).toEqual(["fixture:01"]);
  expect(
    (await profile(c)).posts.find((p) => p.id === wall.id)!.suggestions,
  ).toEqual([]);
  const approve = { action: "approve", suggestion: pick.suggestions[0].id };
  await b.put(path).send(approve).expect(403);
  await a.put(path).send(approve).expect(200);
  expect(
    (await profile(c)).posts.find((p) => p.id === wall.id)!.tracks,
  ).toEqual(["fixture:01", "fixture:19"]);
});
