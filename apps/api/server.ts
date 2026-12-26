import { config } from "./config";
import { connect, migrate, main } from "../../db";
import { seed } from "../../db/seed";
import { memoryCache, redisCache } from "./catalog";
import { createApp } from "./app";

export async function serve() {
  const c = config();
  const db = await connect(
    c.DATABASE_URL,
    process.env.E2E ? undefined : ".data",
  );
  await migrate(db);
  if (c.SEED_DEMO === "true") await seed(db);
  const cache = c.REDIS_URL
    ? await redisCache(c.REDIS_URL).catch(() => {
        console.warn("Redis unavailable. Using temporary local cache.");
        return memoryCache();
      })
    : memoryCache();
  const { app } = await createApp(db, c, cache);
  const server = app.listen(
    c.API_PORT,
    process.env.CONTAINER === "yes" ? "0.0.0.0" : "127.0.0.1",
    () => console.log("Demo API ready on port", c.API_PORT),
  );
  async function close() {
    server.close();
    await cache.close?.();
    await db.close();
  }
  return close;
}
if (main(import.meta.url)) {
  const close = await serve();
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, async () => {
      await close();
      process.exit(0);
    });
}
