import type { Store } from "../../db";
export function aggregate(rows: Record<string, any>[], price?: number) {
  const upstream = rows.filter((r) => r.outcome !== "hit"),
    models = rows.filter((r) => r.service === "model");
  const hits = rows.filter((r) => r.cache === "hit").length,
    misses = rows.filter((r) => r.cache === "miss").length;
  const tokens = models.some((r) => r.tokens == null)
    ? null
    : models.reduce((n, r) => n + r.tokens, 0);
  return {
    catalog: upstream.length - models.length,
    hitRatio: hits + misses ? hits / (hits + misses) : null,
    limited: rows.filter((r) => r.status === 429).length,
    models: models.length,
    tokens,
    latency: upstream.length
      ? Math.round(
          upstream.reduce((n, r) => n + r.duration, 0) / upstream.length,
        )
      : null,
    failures: rows.filter((r) => r.validation === false).length,
    fallbacks: rows.filter((r) => r.fallback).length,
    cost:
      price === undefined || tokens === null ? null : (tokens * price) / 1e6,
  };
}
export async function metrics(db: Store, price?: number) {
  const rows = await db.q(
    "select *,to_char(created at time zone 'UTC','YYYY-MM-DD') as day from usage_log where created >= date_trunc('day',now() at time zone 'UTC') - interval '29 days' order by created desc",
  );
  return {
    totals: aggregate(rows, price),
    days: [...new Set(rows.map((r) => r.day))].map((day) => ({
      day,
      ...aggregate(
        rows.filter((r) => r.day === day),
        price,
      ),
    })),
  };
}
