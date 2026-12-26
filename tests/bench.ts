import { performance } from "node:perf_hooks";
import request from "supertest";
import { connect, migrate } from "../db";
import { seed, demoPassword } from "../db/seed";
import { config } from "../apps/api/config";
import { createApp } from "../apps/api/app";
const db = await connect();
await migrate(db);
await seed(db);
const { app, adapter } = await createApp(
  db,
  config({ APP_ENV: "test", SEARCH_LIMIT_PER_MINUTE: "90" }),
);
const agent = request.agent(app).set("X-Mood-Request", "1");
await agent
  .post("/api/auth/login")
  .send({ email: "listener@demo.test", password: demoPassword })
  .expect(200);
const read = () => agent.get("/api/catalog/search?term=calm").expect(200);
await read();
for (const path of ["cached", "uncached"]) {
  const times: number[] = [];
  const before = adapter.calls;
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    if (path === "cached") await read();
    else
      await agent
        .post("/api/discovery")
        .send({
          tags: [
            "calm",
            "happy",
            "focused",
            "nostalgic",
            "energetic",
            "romantic",
          ].filter((_, j) => (i + 1) & (1 << j)),
        })
        .expect(200);
    times.push(performance.now() - start);
  }
  console.log({
    path,
    requests: 30,
    p95ms: times.sort((a, b) => a - b)[28],
    providerCalls: adapter.calls - before,
  });
}
await db.close();
