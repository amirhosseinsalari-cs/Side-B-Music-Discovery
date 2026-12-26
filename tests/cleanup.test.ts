import { test, expect } from "vitest";
import { connect, migrate } from "../db";
import { config } from "../apps/api/config";
import { createApp } from "../apps/api/app";
import request from "supertest";

test("account changes, ownership, activity filters, revocation and cleanup", async () => {
  const db = await connect();
  try {
    await migrate(db);
    const { app } = await createApp(db, config({ APP_ENV: "test" }));
    const client = () => request.agent(app).set("X-Mood-Request", "1");
    const a = client(),
      other = client(),
      guest = client();
    const account = { email: "clean@demo.test", password: "private-demo" };
    await a.post("/api/auth/register").send(account).expect(201);
    await a.post("/api/auth/login").send(account).expect(200);
    await other.post("/api/auth/login").send(account).expect(200);
    await a
      .patch("/api/me")
      .send({ name: "Example", currentPassword: "incorrect" })
      .expect(403);
    await a
      .patch("/api/me")
      .send({
        name: "Example",
        currentPassword: account.password,
        password: "different-demo",
      })
      .expect(200);
    await other.get("/api/me").expect(401);
    expect((await a.get("/api/me")).body.name).toBe("Example");
    const r = (
      await a
        .post("/api/discovery")
        .send({ tags: ["sad"] })
        .expect(200)
    ).body;
    const source = { mood: r.id, revision: r.revision },
      track = r.items[0].id;
    expect(
      (await a.get("/api/history/insights").expect(200)).body[0],
    ).toMatchObject({ tag: "sad", total: 1 });
    expect((await a.get("/api/history?tag=calm")).body).toHaveLength(0);
    await a.get("/api/Admin/usage").expect(404);
    await guest.get("/api/public/cards/short").expect(404);
    const data = { source: r.id, name: "Test", tags: ["sad"] };
    const c = (await a.post("/api/collections").send(data).expect(201)).body;
    const base = "/api/collections/" + c.id;
    for (let i = 0; i < 2; i++)
      await a
        .put(base + "/tracks/" + track)
        .send({ source })
        .expect(200);
    expect((await a.get(base)).body.items).toHaveLength(1);
    expect((await a.get("/api/history/" + r.id)).body.events).toHaveLength(1);
    await a.patch("/api/me").send({ curator: true }).expect(200);
    const publish = async () =>
      "/api/public/collections/" +
      (
        await a
          .post(base + "/publication")
          .send({ confirm: true })
          .expect(200)
      ).body.token;
    const first = await publish();
    await a
      .delete(base + "/tracks/" + track)
      .send({})
      .expect(200);
    await guest.get(first).expect(404);
    await a
      .put(base + "/tracks/" + track)
      .send({ source })
      .expect(200);
    const link = await publish();
    const card = (
      await a
        .post("/api/cards")
        .send({ ...source, tracks: [track], confirm: true })
        .expect(201)
    ).body;
    const cardLink = "/api/public/cards/" + card.token;
    await a
      .put("/api/favorites/" + track)
      .send({ source })
      .expect(200);
    await a.delete("/api/history").send({ confirm: true }).expect(200);
    expect((await a.get("/api/favorites")).body).toHaveLength(1);
    await guest.get(cardLink).expect(200);
    await guest.get(link).expect(200);
    await a.delete("/api/me").send({ confirm: false }).expect(422);
    await a.delete("/api/me").send({ confirm: true }).expect(200);
    await guest.get(cardLink).expect(404);
    await guest.get(link).expect(404);
    for (const table of [
      "users",
      "moods",
      "auth_sessions",
      "discoveries",
      "activities",
      "collections",
      "cards",
      "favorites",
      "collection_tracks",
      "card_tracks",
    ])
      expect(await db.q("select 1 from " + table)).toHaveLength(0);
  } finally {
    await db.close();
  }
});
