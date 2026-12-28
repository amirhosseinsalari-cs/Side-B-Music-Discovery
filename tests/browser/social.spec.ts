import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";

async function login(page: Page, role: string) {
  await page.goto("/connect");
  await page.getByLabel("Email").fill(role + "@demo.test");
  await page.getByLabel("Password").fill("listen-local");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Meet listeners")).toBeVisible();
}
const fits = async (page: Page) =>
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);
test("two listeners share a pick, react, accept a request and exchange a private song", async ({
  page,
  browser,
  baseURL,
}) => {
  const b = await browser.newPage({ baseURL });
  const errors: string[] = [];
  for (const p of [page, b]) p.on("pageerror", (e) => errors.push(e.message));
  await login(page, "listener");
  await login(b, "curator");
  await page.getByLabel("Choose a song").selectOption("fixture:07");
  await page.getByPlaceholder("Why this song?").fill("For a rainy walk ☔");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByText("For a rainy walk ☔")).toBeVisible();
  await b.reload();
  const post = b.locator(".post").filter({ hasText: "For a rainy walk" });
  await post.getByLabel("Save privately").click();
  await expect(post.getByLabel("Remove from favorites")).toBeVisible();
  await post.getByLabel("Like selection").click();
  await expect(post.getByLabel("Remove reaction")).toBeVisible();
  await b.screenshot({ path: "tmp/network.png" });
  await expect(page.getByLabel("Notifications")).toHaveText("1", {
    timeout: 10000,
  });
  await page.getByLabel("Notifications").click();
  await expect(page.getByText(/reacted to your selection/)).toBeVisible();
  await page.getByText("Mark all read").click();
  await expect(page.getByLabel("Notifications")).toHaveText("");
  await page.getByLabel("Notifications").click();
  await b.getByText("Request chat").click();
  await b.getByLabel("Optional song").selectOption("fixture:11");
  await b.getByText("Send request").click();
  await expect(b.getByText("Waiting for acceptance")).toBeVisible();
  await expect(b.getByPlaceholder("Write a message")).toHaveCount(0);
  await page.getByLabel("Messages", { exact: true }).click();
  await page.getByText("Review request").click();
  await page.getByText("Accept", { exact: true }).click();
  await expect(page.getByPlaceholder("Write a message")).toBeVisible();
  await b.getByLabel("Attach a song").selectOption("fixture:13");
  await b
    .getByPlaceholder("Add a dedication")
    .fill("This reminds me of you 🎧");
  await b.getByText("Send", { exact: true }).click();
  await expect(page.getByRole("log")).toContainText("This reminds me of you", {
    timeout: 12000,
  });
  await page.getByLabel("Attach a song").selectOption("fixture:05");
  await page.getByText("Send", { exact: true }).click();
  await page.getByText("Friendship soundtrack").click();
  await expect(page.getByText("Between Us")).toBeVisible();
  await page.getByText("Friendship soundtrack").click();
  await page.getByText("Try Pro").click();
  await expect(page.getByText("Return to Free")).toBeVisible();
  await page.screenshot({ path: "tmp/social-chat.png", fullPage: true });
  await page.getByText("Return to Free").click();
  await expect(page.getByText("Try Pro")).toBeVisible();
  await b.setViewportSize({ width: 360, height: 800 });
  await b.getByRole("button", { name: "فارسی" }).click();
  await expect(b.getByRole("log")).toContainText("Golden Hour", {
    timeout: 12000,
  });
  await fits(b);
  await b.screenshot({ path: "tmp/chat-fa.png", fullPage: true });
  await page.getByRole("button", { name: "Play Guess My Mood" }).click();
  for (const [i, id] of ["fixture:02", "fixture:04", "fixture:08"].entries())
    await page.getByLabel("Clue " + (i + 1)).selectOption(id);
  await page.getByLabel("Secret mood 🥰").click();
  await page.getByRole("button", { name: "Send challenge" }).click();
  await expect(page.getByRole("log")).toContainText("Waiting for a guess");
  await expect(b.getByLabel("حدس 🥰")).toBeVisible({ timeout: 10000 });
  await fits(b);
  await b.getByLabel("حدس 🥰").click();
  await expect(b.getByRole("log")).toContainText("درست بود!");
  await expect(page.getByRole("log")).toContainText("A match!", {
    timeout: 10000,
  });
  await b.goto("/connect");
  await expect(b.locator(".post").first()).toBeVisible();
  await fits(b);
  await b.screenshot({ path: "tmp/feed-fa.png", fullPage: true });
  await page.goto("/profile");
  await page
    .getByRole("textbox", { name: "Bio", exact: true })
    .fill("Dusk until dawn");
  const image = await sharp({
    create: { width: 220, height: 170, channels: 3, background: "#6545ae" },
  })
    .png()
    .toBuffer();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "image.png", mimeType: "image/png", buffer: image });
  await expect(page.locator(".identity img[alt='']").first()).toHaveAttribute(
    "src",
    /^data:/,
  );
  await page.getByText("Save music profile").click();
  await expect(page.getByText("Profile updated")).toBeVisible();
  await page.reload();
  await expect(page.locator(".identity")).toContainText("Dusk until dawn");
  await expect(page.locator(".avatar img")).toHaveAttribute(
    "src",
    /^data:image\/webp/,
  );
  await page.screenshot({ path: "tmp/social-profile.png" });
  await page.getByText("Remove photo").click();
  await page.getByText("Save music profile").click();
  await expect(page.getByText("Profile updated")).toBeVisible();
  await b.close();
  expect(errors).toEqual([]);
});
