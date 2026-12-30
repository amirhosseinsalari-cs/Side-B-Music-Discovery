import { expect, test, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { connect, migrate, type Store } from "../db";
import { createApp } from "../apps/api/app";
import { config } from "../apps/api/config";
import { seed, demoPassword } from "../db/seed";
import { journey, palette, type LabData } from "@mood/contracts";
let db: Store, service: Awaited<ReturnType<typeof createApp>>;
const agent = () => request.agent(service.app).set("X-Mood-Request", "1");
type Client = ReturnType<typeof agent>;
let a: Client, b: Client, c: Client;
const root = "/api/social/lab",
  read = async (client: Client) =>
    (await client.get(root).expect(200)).body as LabData;
const ids = ["fixture:01", "fixture:03", "fixture:09", "fixture:22"];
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
});
afterAll(async () => {
  await db.close();
});
test("mood journeys use ten distinct tracks and changing comfort changes style without changing catalog", async () => {
  const { catalog, sessions } = await read(a);
  expect(sessions[0].tracks).toHaveLength(3);
  const smooth = journey(catalog, "sad", "happy", false);
  expect(new Set(smooth.map((t) => t.id)).size).toBe(10);
  expect(smooth[0].tags[0]).toBe("sad");
  expect(smooth[9].tags[0]).toBe("happy");
  expect(smooth).not.toEqual(journey(catalog, "sad", "happy", true));
  expect(
    palette(catalog, "calm", ["acoustic", "folk"], 0).every((t) =>
      ["acoustic", "folk"].includes(t.genres[0]),
    ),
  ).toBe(true);
  expect(
    palette(catalog, "calm", ["acoustic", "folk"], 100).some((t) =>
      t.genres.includes("folk"),
    ),
  ).toBe(false);
  const match = await a
    .post(root + "/compare")
    .send({ phrases: ["lonely", "آرام"] })
    .expect(200);
  expect(match.body).toEqual([["sad"], ["calm"]]);
  await a
    .put(root + "/vote")
    .send({ track: "fixture:99", vote: 1 })
    .expect(422);
  await a
    .put(root + "/vote")
    .send({ track: ids[1], vote: -1 })
    .expect(200);
  expect((await a.get("/api/me")).body.feedback[ids[1]]).toEqual(-1);
});
test("sealed records redact notes and tracks until opening, owner can simulate or delete", async () => {
  const v = {
    start: "calm",
    end: "happy",
    tracks: ids,
    note: "just ours",
    opens: "2099-12-02",
  };
  await agent().get(root).expect(401);
  await a
    .post(root + "/records")
    .send({ ...v, tracks: [ids[0], ids[0]] })
    .expect(422);
  await a
    .post(root + "/records")
    .send({ ...v, opens: "2001-01-01" })
    .expect(422);
  const {
    body: { id },
  } = await a
    .post(root + "/records")
    .send(v)
    .expect(201);
  const path = root + "/records/" + id;
  expect((await read(a)).records[0]).toMatchObject({ tracks: [], note: null });
  expect((await read(b)).records).toEqual([]);
  await b.get(path + "/preview").expect(404);
  await b.delete(path).send({}).expect(404);
  expect((await a.get(path + "/preview")).body.note).toBe(v.note);
  await db.q("update pressings set opens=current_date-1 where id=$1", [id]);
  expect((await read(a)).records[0].tracks).toEqual(ids);
  await a.delete(path).send({}).expect(200);
});
test("closing tracks require live invitations, signed-in distinct verified picks and owner republication", async () => {
  const {
    body: { id, token },
  } = await a
    .post(root + "/finale")
    .send({ tracks: ids, confirm: true })
    .expect(201);
  const path = root + "/invite/" + token,
    guest = "/api/public/cards/";
  await agent().put(path).send({ track: "fixture:08" }).expect(401);
  await a.put(path).send({ track: "fixture:08" }).expect(422);
  await b.put(path).send({ track: ids[2] }).expect(422);
  await b.put(path).send({ track: "fixture:99" }).expect(422);
  const propose = async () => {
    await b.put(path).send({ track: "fixture:08" }).expect(200);
    const card = (await read(a)).cards.find((item) => item.id === id)!;
    return root + "/suggestions/" + card.suggestions[0].id;
  };
  const first = await propose();
  await c.delete(first).send({}).expect(404);
  await a.delete(first).send({}).expect(200);
  const approval = await propose();
  const snapshot = (await agent().get(guest + token)).body;
  expect(snapshot.items).toHaveLength(4);
  expect(snapshot.suggestions).toBeUndefined();
  await b.post(approval).send({ confirm: true }).expect(404);
  await a.post(approval).send({}).expect(422);
  const { body: published } = await a
    .post(approval)
    .send({ confirm: true })
    .expect(200);
  await agent()
    .get(guest + token)
    .expect(404);
  const card = (
    await agent()
      .get(guest + published.token)
      .expect(200)
  ).body;
  expect(card.items).toHaveLength(5);
  expect(card.shared).toEqual({});
  await a
    .delete("/api/cards/" + id)
    .send({ confirm: true })
    .expect(200);
  await agent()
    .get(guest + published.token)
    .expect(404);
});
