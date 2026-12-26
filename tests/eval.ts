import { strict as assert } from "node:assert";
import { mood, profile } from "@mood/contracts";
import cases from "./fixtures/moods.json";
import { AI, MockModel } from "../apps/api/ai";
import { Gateway, MockCatalog, memoryCache } from "../apps/api/catalog";
import { config } from "../apps/api/config";
const c = config({ APP_ENV: "test" }),
  log = async () => {};
const ai = new AI(new MockModel(), c, log),
  g = new Gateway(new MockCatalog(), memoryCache(), c, log);
let valid = 0,
  matched = 0,
  fallbacks = 0,
  rejected = 0,
  total = 0,
  verified = 0,
  relevant = 0;
for (const x of cases) {
  const input = mood.safeParse({ text: x.text });
  assert.equal(input.success, !x.reject);
  if (!input.success) {
    rejected++;
    continue;
  }
  const r = await ai.interpret(input.data);
  if (profile.safeParse(r.value).success) valid++;
  if (x.tags.every((t) => r.value.tags.includes(t))) matched++;
  const pool = await g.pool(r.value),
    list = await ai.rank(r.value, pool, []);
  if (r.fallback || list.fallback) fallbacks++;
  assert(list.items.length > 0);
  for (const item of list.items) {
    total++;
    if (
      pool.some(
        (t) =>
          t.id === item.id &&
          t.title === item.title &&
          t.artist === item.artist,
      )
    )
      verified++;
    if (item.tags.some((t) => x.tags.includes(t))) relevant++;
  }
}
const eligible = cases.length - rejected;
console.log({
  cases: cases.length,
  eligible,
  rejected,
  valid,
  matched,
  fallbacks,
  total,
  verified,
  outOfPool: total - verified,
  tagOverlap: relevant,
});
assert(
  eligible >= 20 &&
    valid === eligible &&
    matched === eligible &&
    verified === total &&
    total > 0 &&
    !fallbacks,
);
