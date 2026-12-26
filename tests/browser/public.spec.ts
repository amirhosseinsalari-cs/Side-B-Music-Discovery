import { test, expect, type Page } from "@playwright/test";
async function signIn(page: Page, path: string, role: string) {
  await page.goto(path);
  await page.getByLabel("Email").fill(role + "@demo.test");
  await page.getByLabel("Password").fill("listen-local");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("Sign out")).toBeVisible();
}
test("curator publication, second listener, admin decision and revocation", async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = page;
  await signIn(owner, "/profile", "listener");
  await owner.getByLabel("Curator mode").click();
  await expect(owner.getByLabel("Curator mode")).toBeChecked();
  await owner.goto("/collections");
  const section = owner
    .locator("section")
    .filter({ hasText: "Morning light" })
    .first();
  await section.getByText("Suggest name").click();
  await expect(section.getByText(/suggestion/)).toBeVisible();
  await section.getByPlaceholder("Collection name").fill("Blue afternoon");
  await section.getByText("Save changes").click();
  await expect(
    owner.getByRole("heading", { name: "Blue afternoon" }),
  ).toBeVisible();
  const renamed = owner
    .locator("section")
    .filter({ hasText: "Blue afternoon" })
    .first();
  const first = await renamed.locator("article h3").first().innerText();
  await renamed.getByLabel("Move down").first().click();
  await expect(renamed.locator("article h3").nth(1)).toHaveText(first);
  await owner.reload();
  await expect(renamed.locator("article h3").nth(1)).toHaveText(first);
  owner.on("dialog", (dialog) => dialog.accept());
  await renamed.getByText("Publish", { exact: true }).click();
  const open = renamed.getByText(/Open public link/);
  await expect(open).toBeVisible();
  const url = new URL((await open.getAttribute("href"))!, baseURL).href;
  const guest = await browser.newPage({ baseURL });
  await guest.goto(url);
  await expect(
    guest.getByRole("heading", { name: "Blue afternoon" }),
  ).toBeVisible();
  await expect(guest.getByText("A quiet morning")).toHaveCount(0);
  const viewer = await browser.newPage({ baseURL });
  await signIn(viewer, "/", "curator");
  await viewer.goto(url);
  await viewer.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(viewer.getByText("Following collection")).toBeVisible();
  await viewer.getByText("Report collection").click();
  await viewer.getByText("Submit report").click();
  await expect(viewer.getByText("Report sent for review")).toBeVisible();
  await viewer.goto("/following");
  await expect(
    viewer.getByRole("heading", { name: "Blue afternoon" }),
  ).toBeVisible();
  const admin = await browser.newPage({ baseURL });
  await signIn(admin, "/", "admin");
  await admin.getByRole("link", { name: "Admin" }).click();
  await expect(
    admin.getByRole("heading", { name: "Blue afternoon" }),
  ).toBeVisible();
  await expect(admin.getByText(/API usage/)).toBeVisible();
  admin.on("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "hide", exact: true }).click();
  await expect(admin.getByText(/No reports/)).toBeVisible();
  expect((await guest.reload())?.status()).toBe(404);
  await expect(guest.getByText("This link is unavailable")).toBeVisible();
  await viewer.reload();
  await expect(viewer.getByText("Collection unavailable")).toBeVisible();
  await owner.reload();
  await expect(renamed.getByText(/hidden by an Admin/)).toBeVisible();
  await Promise.all([guest.close(), viewer.close(), admin.close()]);
});
