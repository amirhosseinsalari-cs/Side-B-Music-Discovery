import { expect, test, type Locator } from "@playwright/test";

async function usesEmojiFont(locator: Locator) {
  await expect(locator).toBeVisible();
  const family = await locator.evaluate(
    (el) => getComputedStyle(el).fontFamily,
  );
  expect(family).toMatch(/Apple Color Emoji.*Fluent Emoji Color/);
}

test("emoji keep their Unicode values in both languages, history and shared cards", async ({
  page,
  browser,
  baseURL,
}) => {
  const requestFonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") requestFonts.push(request.url());
  });
  await page.goto("/discover");
  await page.getByText("Try the listener demo").click();
  const picker = page.locator(".emoji");
  await expect(picker).toHaveCount(8);
  await usesEmojiFont(picker.first());
  const draft = "Rainy day 🌧️ 🎧 🥰 ❤️";
  const editor = page.getByLabel("Describe your mood");
  await usesEmojiFont(editor);
  await editor.fill(draft);
  await page.getByRole("button", { name: "🌙" }).click();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "tmp/emoji-desktop.png" });
  const fontState = await page.evaluate(() =>
    Array.from(document.fonts)
      .filter((f) => f.family.includes("Fluent Emoji Color"))
      .map((f) => f.status),
  );
  expect(fontState.length).toBeGreaterThan(0);
  expect(fontState).not.toContain("error");
  if (process.platform === "win32") expect(fontState).toContain("loaded");
  expect(requestFonts.every((url) => new URL(url).origin === baseURL)).toBe(
    true,
  );
  await page.getByRole("button", { name: "فارسی" }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator("textarea")).toHaveValue(draft);
  await expect(page.getByRole("button", { name: "🌙" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await usesEmojiFont(page.locator("textarea"));
  await page.locator("textarea").fill("بارون 🌧️ 🎧 🥰 ❤️");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "tmp/emoji-mobile.png" });
  const tops = await picker.evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  await page.getByText("پیدا کردن آهنگ").click();
  await page.getByRole("checkbox", { name: "کارت حال‌وهوا" }).first().check();
  await page.getByRole("checkbox", { name: /افزودن 🌙/ }).check();
  page.on("dialog", (d) => d.accept());
  await page.getByText("ساخت کارت عمومی").click();
  const link = page.getByRole("link", { name: /باز کردن پیوند عمومی/ });
  await expect(link).toBeVisible();
  const guest = await browser.newPage({ baseURL });
  await guest.goto((await link.getAttribute("href"))!);
  const shared = guest.getByText("🌙", { exact: true });
  await usesEmojiFont(shared);
  await expect(guest.locator("main")).not.toContainText("🎧");
  await guest.close();
  await page.goto("/history");
  const heading = page.locator("h2").first();
  await expect(heading).toContainText("بارون 🌧️ 🎧 🥰 ❤️ 🌙");
  await usesEmojiFont(heading);
});
