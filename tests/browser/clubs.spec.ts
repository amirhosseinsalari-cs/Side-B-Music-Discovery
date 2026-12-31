import { test, expect, type Page } from "@playwright/test";
async function enter(p: Page, role: string) {
  await p.goto("/connect?clubs");
  await p.getByLabel("Email").fill(role + "@demo.test");
  await p.getByLabel("Password").fill("listen-local");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.getByText("Start a club")).toBeVisible();
}
test("club invitation, contribution, hidden identity, voluntary passport and wall removal", async ({
  page,
  browser,
  baseURL,
}) => {
  const b = await browser.newPage({ baseURL });
  const errors: string[] = [];
  for (const p of [page, b]) p.on("pageerror", (e) => errors.push(e.message));
  await enter(page, "listener");
  await enter(b, "curator");
  await page.getByPlaceholder("Name or theme").fill("Study hour");
  await page.getByText("Create club").click();
  await page.getByText("Invite a friend").click();
  const invite = await page.locator(".lab code").innerText();
  await b.getByPlaceholder("Invitation code").fill(invite);
  await b.getByText("Join club").click();
  await b.getByLabel("Club song").selectOption("fixture:20");
  await b.getByPlaceholder("Note to the room").fill("On repeat");
  await b.getByText("Contribute", { exact: true }).click();
  await expect(b.getByText("On repeat")).toBeVisible();
  await page.reload();
  await page.getByText("Vote", { exact: true }).click();
  await expect(page.getByText("Your vote")).toBeVisible();
  await page.getByPlaceholder("Reply to this pick").fill("A study favorite");
  await page.getByText("Reply to room").click();
  await expect(page.getByText("A study favorite")).toBeVisible();
  await page.screenshot({ path: "tmp/room.png" });
  await page.getByText("Secret Soundtrack", { exact: true }).click();
  await page.getByText("Ask anonymously").click();
  await expect(page.getByText("Your request")).toBeVisible();
  await b.reload();
  await b.getByText("Secret Soundtrack", { exact: true }).click();
  await b.getByLabel("Anonymous song").selectOption("fixture:02");
  await b.getByText("Answer with song").click();
  await expect(b.getByText("Your answer")).toBeVisible();
  await page.reload();
  await page.getByText("Secret Soundtrack", { exact: true }).click();
  await page.getByText("Send thanks").click();
  await expect(page.getByText("Thanks sent")).toBeVisible();
  await expect(page.locator(".lab")).not.toContainText("Nika");
  await page.goto("/connect");
  await page.getByText("Build my vinyl wall & passport").click();
  await page.getByLabel("Add a wall song").selectOption("fixture:39");
  await page.getByLabel("Add a wall song").selectOption("fixture:22");
  await page.getByPlaceholder("Region or city (optional)").fill("Shiraz");
  await page.getByPlaceholder("Sleeve note").fill("Day trip");
  await page.getByText("Publish on wall").click();
  await expect(page.getByText("Musical passport")).toBeVisible();
  await b.goto("/connect");
  await b.getByText("Around the World").click();
  await expect(b.getByText("Day trip")).toBeVisible();
  const card = b.locator(".post").filter({ hasText: "Day trip" });
  await card.getByLabel("Save privately").last().click();
  await expect(card.getByLabel("Remove from favorites")).toBeVisible();
  await page.getByText("Build my vinyl wall & passport").click();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Delete post").first().click();
  await expect(page.getByText("Day trip")).toHaveCount(0);
  await b.reload();
  await expect(b.getByText("Meet listeners")).toBeVisible();
  await expect(b.getByText("Day trip")).toHaveCount(0);
  await b.goto("/connect?clubs");
  await b.setViewportSize({ width: 360, height: 800 });
  await b.getByRole("button", { name: "فارسی" }).click();
  await expect(b.locator(".lab")).toContainText("Study hour");
  expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await b.close();
  expect(errors).toEqual([]);
});
