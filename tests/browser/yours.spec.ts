import { test, expect, type Page } from "@playwright/test";
export async function enter(p: Page, name: string) {
  await p.goto("/yours");
  await p.getByLabel("Email").fill(name + "@demo.test");
  await p.getByLabel("Password").fill("listen-local");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.locator(".journey-line .song-row")).toHaveCount(10);
}
test("build a record, seal a capsule, compare styles, vote and publish with a friend", async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, "listener");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.screenshot({ path: "tmp/journey.png" });
  await expect(page.getByText("Export artwork")).toHaveAttribute(
    "href",
    /^data:image\/svg/,
  );
  await button("Save vinyl").click();
  await button("Open record").first().click();
  await page.getByLabel("Make a private time capsule").check();
  await page.getByPlaceholder("Note to my future self").fill("Only for me");
  await button("Seal capsule").click();
  await button("Simulate opening day").first().click();
  await expect(page.getByText("Only for me").first()).toBeVisible();
  await button("Butterfly Effect").click();
  await button("Compare").click();
  await expect(page.locator(".lab .song-row")).toHaveCount(12);
  await button("Explore styles").click();
  await expect(page.locator(".lab .song-row")).toHaveCount(20);
  await button("Blind Discovery").click();
  await expect(page.locator(".lab .song-row")).toHaveCount(0);
  await button("Love").click();
  await expect(page.locator(".lab .song-row")).toHaveCount(1);
  await button("My constellation").click();
  await expect(page.locator(".sky")).toBeVisible();
  await button("Mood Journey").click();
  page.once("dialog", (d) => d.accept());
  await button("Invite a friend to finish four songs").click();
  const href = await page
    .locator(".lab a[href^='/m/']")
    .first()
    .getAttribute("href");
  const other = await browser.newPage({ baseURL });
  await enter(other, "curator");
  await other.goto(href!);
  await other.getByLabel("Closing song").selectOption({ index: 1 });
  await other.getByText("Suggest a closer").click();
  await expect(other.getByText(/Suggested ·/)).toBeVisible();
  await page.goto("/yours?tab=finale");
  page.once("dialog", (d) => d.accept());
  await button("Accept & republish").click();
  await expect(page.getByText(/Five songs published/)).toBeVisible();
  await expect((await other.goto(href!))?.status()).toBe(404);
  await other.close();
  await page.setViewportSize({ width: 360, height: 800 });
  await button("Mood Journey").click();
  await button("فارسی").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.screenshot({ path: "tmp/journey-fa.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  expect(errors).toEqual([]);
});
