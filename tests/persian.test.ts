import { expect, test } from "vitest";
import { choices, mood, reasons } from "@mood/contracts";
import { AI, MockModel, minimize, rules } from "../apps/api/ai";
import { config } from "../apps/api/config";
import { initialLocale, translations } from "../apps/web/i18n";
import { fixtures } from "../apps/api/catalog";

test("explicit choice overrides browser language, unrelated cookies are ignored", () => {
  expect(initialLocale("en", "fa-IR")).toBe("en");
  expect(initialLocale("fa", "en-US")).toBe("fa");
  expect(initialLocale("bad", "fa-IR,fa;q=0.9")).toBe("fa");
  expect(initialLocale(undefined, "en-GB,fa;q=0.5")).toBe("en");
  expect(initialLocale()).toBe("en");
});
test("every Persian tag round-trips and reports keep their canonical codes", () => {
  const { tr } = translations("fa");
  for (const key of choices) {
    expect(tr(key)).not.toBe(key);
    expect(minimize(mood.parse({ text: tr(key) })).tags).toContain(key);
  }
  for (const reason of reasons) expect(tr(reason)).not.toBe(reason);
  expect(translations("en").tr("happy")).toBe("happy");
});
test("Persian cues normalize Arabic keyboard variants without exposing or rewriting raw text", async () => {
  const raw = "عصر بارونی در شيراز، دل‌تنگ و عاشق";
  const input = mood.parse({ text: raw });
  const model = new MockModel();
  const ai = new AI(model, config({}), async () => {});
  const { value } = await ai.interpret(input);
  expect(value.tags).toEqual(["calm", "nostalgic", "romantic"]);
  expect(value.keywords).toEqual(["rainy day"]);
  const { value: edit } = await ai.refine(
    value,
    "آهنگ‌های قديمي‌تر و بي‌كلام و آروم‌تر",
  );
  expect(edit).toEqual({
    kind: "change",
    delta: { tempo: "slow", yearBefore: 2000, vocals: "instrumental" },
  });
  expect((await ai.refine(value, "آشنا یا جدید")).value.kind).toBe("clarify");
  expect(input.text).toBe(raw);
  expect(model.calls.map((c) => c.user).join(" ")).not.toMatch(
    /\p{Script=Arabic}/u,
  );
});
test("all generated mock reasons, captions, daily mixes and fallback messages render in Persian", async () => {
  const fa = translations("fa");
  const en = translations("en");
  for (const state of ["none", "malformed"]) {
    const ai = new AI(new MockModel(state), config({}), async () => {});
    for (const tag of choices) {
      const profile = rules({ tags: [tag], keywords: [] });
      const results = await ai.rank(profile, fixtures, []);
      const mix = await ai.name([tag], results.items, "Evening");
      const card = await ai.card(results.items);
      for (const field of [
        mix.value.title,
        mix.value.summary,
        card.value.caption,
        ...results.items.map((t) => t.reason),
      ]) {
        expect(fa.generated(field)).not.toMatch(/[a-z]/i);
        expect(en.generated(field)).toBe(field);
      }
    }
  }
  expect(fa.changes("vocals reduced, Before 2000 · Updated matches")).toBe(
    "آواز کمتر، پیش از ۲۰۰۰ · نتایج به‌روز شد",
  );
  expect(fa.generated("Untouched title")).toBe("Untouched title");
});
