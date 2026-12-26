import { z } from "zod";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
if (existsSync(".env") && !process.env.VITEST && !process.env.E2E)
  process.loadEnvFile();
const integer = (n: number, max = 100000) =>
  z.coerce.number().int().positive().max(max).default(n);
export function config(
  source: Record<string, string | undefined> = process.env,
) {
  const c = z
    .object({
      APP_ENV: z.enum(["demo", "test", "production"]).default("demo"),
      APP_ORIGIN: z.url().default("http://localhost:3000"),
      API_PORT: integer(4000, 65535),
      DATABASE_URL: z.string().default(""),
      REDIS_URL: z.string().default(""),
      SESSION_SECRET: z.string().default(""),
      SEED_DEMO: z.enum(["true", "false"]).default("true"),
      CATALOG_MODE: z.enum(["mock", "live"]).default("mock"),
      LLM_MODE: z.enum(["mock", "live"]).default("mock"),
      PROVIDER_TIMEOUT_MS: integer(3000),
      LLM_TIMEOUT_MS: integer(5000),
      CATALOG_TTL_SECONDS: integer(300),
      PROVIDER_LIMIT_PER_MINUTE: integer(180),
      LLM_MAX_TOKENS: integer(1400, 4000),
      MAX_RETRIES: z.coerce.number().int().min(0).max(1).default(1),
      SEARCH_LIMIT_PER_MINUTE: integer(60),
      APP_TIMEZONE: z.string().default("UTC"),
      PRICE_PER_MILLION: z.preprocess(
        (n) => (n === "" ? undefined : n),
        z.coerce.number().nonnegative().optional(),
      ),
      MOCK_FAILURE: z
        .enum([
          "none",
          "timeout",
          "malformed",
          "outage",
          "foreign",
          "empty",
          "429",
          "catalog",
        ])
        .default("none"),
    })
    .parse(source);
  if (c.APP_ENV === "production")
    throw Error(
      "Release blocked until live adapters and production configuration are reviewed.",
    );
  if (c.CATALOG_MODE !== "mock")
    throw Error("Live catalog disabled pending PB-011");
  if (c.LLM_MODE !== "mock")
    throw Error("Live model disabled pending endpoint approval");
  if (c.SESSION_SECRET.length < 32)
    c.SESSION_SECRET = randomBytes(32).toString("hex");
  new Intl.DateTimeFormat("en", { timeZone: c.APP_TIMEZONE });
  return c;
}
export type Config = ReturnType<typeof config>;
