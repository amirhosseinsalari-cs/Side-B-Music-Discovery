import { test, expect } from "@playwright/test";

test("Persian stays selected across routes, preserves edits and translates results and guest cards", async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "فارسی" }).click();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("dir", "rtl");
  await expect(root).toHaveAttribute("lang", "fa");
  await expect(page.getByLabel("ایمیل")).toHaveAttribute("dir", "ltr");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "tmp/fa-login.png" });
  await page.getByRole("button", { name: "امتحان نسخهٔ نمایشی شنونده" }).click();
  await expect(page.locator("article")).toHaveCount(10);
  await expect(page.locator(".section h2")).toHaveText(/[\u0600-\u06ff]/);
  await page.getByRole("link", { name: "از حست بگو" }).click();
  await expect(root).toHaveAttribute("dir", "rtl");
  const mood = "عصر بارونی توی شیراز، یه کم دلتنگم";
  await page.getByLabel("حال‌وهوایت را توصیف کن").fill(mood);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByLabel("Describe your mood")).toHaveValue(mood);
  await expect(root).toHaveAttribute("dir", "ltr");
  await page.getByRole("button", { name: "فارسی" }).click();
  await page.getByRole("button", { name: "پیدا کردن آهنگ" }).click();
  await expect(page.locator(".section h2")).toContainText("آرام + نوستالژیک");
  await expect(page.locator(".reason").first()).not.toContainText(/[a-z]/i);
  await page.getByLabel("تنظیم نتایج").fill("آواز کمتر و آهنگ‌های قدیمی‌تر");
  await page.getByRole("button", { name: "تنظیم", exact: true }).click();
  await expect(page.locator(".section p")).toContainText(
    "آواز کمتر · پیش از ۲۰۰۰",
  );
  await page.getByLabel("تمپو").selectOption({ label: "تند" });
  await expect(page.locator(".section p")).toContainText("تمپوی تند");
  const first = await page.locator("article h3").first().innerText();
  await page.getByRole("checkbox", { name: "کارت حال‌وهوا" }).first().check();
  await page.getByRole("button", { name: "English" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Mood Card" }).first(),
  ).toBeChecked();
  await expect(page.locator("article h3").first()).toHaveText(first);
  await expect(page.locator(".section p")).toContainText("fast tempo");
  await page.getByRole("button", { name: "فارسی" }).click();
  page.once("dialog", async (d) => {
    expect(d.message()).toContain("برای همهٔ کسانی");
    await d.accept();
  });
  await page.getByRole("button", { name: "ساخت کارت عمومی" }).click();
  const link = page.getByRole("link", { name: /باز کردن پیوند عمومی/ });
  await expect(link).toBeVisible();
  const guest = await browser.newPage({ locale: "fa-IR", baseURL });
  await guest.goto((await link.getAttribute("href"))!);
  await expect(guest.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(guest.locator("h1")).toContainText("لحظه‌ای");
  await expect(guest.locator("article h3")).toHaveText(first);
  await expect(guest.locator("body")).not.toContainText(mood);
  await guest.close();
  await page.goto("/history");
  await expect(page.locator("h2").first()).toContainText(mood);
  await page.getByRole("button", { name: "English" }).click();
  await page.reload();
  await expect(root).toHaveAttribute("lang", "en");
  await expect(page.locator("h2").first()).toContainText(mood);
  expect(errors).toEqual([]);
});

test("Persian initial HTML, mobile layout, library and errors", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    locale: "fa-IR",
    viewport: { width: 360, height: 800 },
  });
  const response = await page.goto("/discover");
  expect(await response!.text()).toMatch(/<html[^>]+lang="fa"[^>]+dir="rtl"/);
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  await page.getByLabel("ایمیل").fill("noaccount@demo.test");
  await page.getByLabel("رمز عبور").fill("not-a-user");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.locator(".toast[role=alert]")).toContainText(
    "ایمیل یا رمز عبور اشتباه است.",
  );
  await page.getByRole("button", { name: "بستن", exact: true }).click();
  await page.getByText("امتحان نسخهٔ نمایشی شنونده").click();
  await page.getByRole("button", { name: "عاشقانه", exact: true }).click();
  await page.getByText("پیدا کردن آهنگ").click();
  await expect(page.locator("article")).toHaveCount(10);
  await expect(page.locator(".section h2")).toHaveText("عاشقانه");
  await page.screenshot({ path: "tmp/fa-mobile.png" });
  await fits();
  await page.goto("/collections");
  const suggestion = page.getByRole("button", { name: "پیشنهاد نام" }).first();
  await suggestion.click();
  await expect(page.getByPlaceholder("نام مجموعه").nth(1)).toHaveValue(/^موج /);
  await expect(page.getByPlaceholder("توضیحات اختیاری").nth(1)).toHaveValue(
    /^گلچینی /,
  );
  await page.getByPlaceholder("نام مجموعه").first().fill("موسیقی شب");
  await page.getByRole("button", { name: "آرام", exact: true }).first().click();
  await page.getByRole("button", { name: "ساخت مجموعه", exact: true }).click();
  await expect(page.getByRole("heading", { name: "موسیقی شب" })).toBeVisible();
  await page
    .getByLabel("فیلتر بر اساس حال‌وهوا")
    .selectOption({ label: "آرام" });
  await expect(page.getByRole("heading", { name: "موسیقی شب" })).toBeVisible();
  await fits();
  await page.goto("/missing");
  await expect(page.locator("h1")).toHaveText("این پیوند در دسترس نیست");
  await page.close();
});
