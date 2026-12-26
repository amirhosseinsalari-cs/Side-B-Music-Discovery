import { test, expect } from "@playwright/test";
test("listener can save, refine, share and return after logout", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.screenshot({ path: "test-results/sign-in.png" });
  await page.getByText("Try the listener demo").click();
  await expect(page.getByText("Describe a mood")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(10);
  await expect(page.locator("img.cover")).toHaveCount(10);
  await page.screenshot({ path: "test-results/home.png" });
  expect((await page.request.get("/admin")).status()).toBe(403);
  await page.getByText("Describe a mood").click();
  await page
    .getByLabel("Describe your mood")
    .fill("Rainy Sunday, a bit nostalgic");
  await page.getByText("Find music").click();
  await expect(page.locator("article")).toHaveCount(10);
  await expect(page.getByText(/AI · mock · Mood profile/)).toBeVisible();
  await expect(page.locator(".reason").first()).toContainText("AI");
  const title = await page.locator("article h3").first().innerText();
  await page.locator(".heart").first().click();
  await expect(page.getByText("Saved to favorites")).toBeVisible();
  await page.getByText("More upbeat").click();
  await expect(page.getByText(/Energy 50%/)).toBeVisible();
  await page.getByLabel("Refine results").fill("less vocals and older songs");
  await page.getByRole("button", { name: "Refine", exact: true }).click();
  await expect(page.locator(".section p")).toContainText(
    "Vocals reduced · Before 2000",
  );
  await page.getByRole("checkbox", { name: "Mood Card" }).first().check();
  page.on("dialog", (d) => d.accept());
  await page.getByText("Create public card").click();
  const link = page.getByText(/Open public link/);
  await expect(link).toBeVisible();
  const guest = await browser.newPage();
  await guest.goto(
    new URL((await link.getAttribute("href"))!, page.url()).href,
  );
  await expect(guest.locator("article")).toHaveCount(1);
  await expect(guest.locator("body")).not.toContainText("Rainy Sunday");
  await guest.close();
  await page.getByRole("link", { name: "Favorites" }).click();
  await page.reload();
  await expect(page.getByText(title)).toBeVisible();
  await page.getByLabel("Sign out").click();
  await page.getByText("Try the listener demo").click();
  await expect(page.getByText("Describe a mood")).toBeVisible();
  await page.goto("/favorites");
  await expect(page.getByText(title)).toBeVisible();
});
test("360px layout, emoji search, preview toggle and library actions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route("**/covers/*.svg", (route) => route.abort());
  await page.goto("/discover");
  await page.getByText("Try the listener demo").click();
  await page.getByRole("button", { name: "🌙" }).click();
  await page.getByText("Find music").click();
  await expect(page.locator("article")).toHaveCount(10);
  await expect(page.locator("svg.cover")).toHaveCount(10);
  await page.locator(".play:enabled").first().click();
  await expect(page.getByText(/Silent preview · 1/)).toBeVisible();
  await page.locator(".play:enabled").nth(1).click();
  await expect(page.locator("progress")).toHaveCount(1);
  await page.screenshot({ path: "test-results/mobile.png" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page
    .locator("article")
    .first()
    .getByLabel(/to collection/)
    .click();
  await page.getByPlaceholder("New collection").fill("Night pool");
  await page.getByText("Create & add").click();
  await expect(page.getByText("Added to collection")).toBeVisible();
  await page.goto("/collections");
  await expect(page.getByText("Night pool", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
