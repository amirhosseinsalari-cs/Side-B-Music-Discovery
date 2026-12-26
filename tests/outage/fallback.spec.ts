import { test, expect } from "@playwright/test";
test("invalid model output displays fallback while saves and history remain available", async ({
  page,
}) => {
  await page.goto("/discover");
  await page.getByText("Try the listener demo").click();
  await page.getByRole("button", { name: "calm", exact: true }).click();
  await page.getByText("Find music").click();
  await expect(page.getByText("Simplified matching is active")).toBeVisible();
  await expect(page.locator(".reason").first()).toContainText("Template");
  await page.locator(".heart").first().click();
  await expect(page.getByText("Saved to favorites")).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByText(/save ·/)).toBeVisible();
  await page.getByText("Use this mood again").first().click();
  await expect(
    page.getByRole("button", { name: "calm", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
