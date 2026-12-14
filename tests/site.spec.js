const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

async function saveScreenshot(page, name) {
  const dir = path.join("test-results", "screenshots");
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, name), fullPage: false, animations: "disabled" });
}

test("homepage opens and presents the main navigation and business sphere", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("./");
  await expect(page).toHaveTitle(/КЛИКАЙ AI/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Понять");
  await expect(page.locator(".ai-scene")).toBeVisible();
  await expect(page.locator('.nav a:not(.nav-cta)[href*="services/"]')).toBeAttached();
  await saveScreenshot(page, "homepage-desktop.png");

  expect(pageErrors, "JavaScript errors on homepage").toEqual([]);
});

test("mobile homepage menu opens, follows a section link and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");

  const menuButton = page.locator(".clickai-menu-toggle");
  const navigation = page.locator("#clickai-site-navigation");

  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(navigation).toHaveClass(/is-open/);
  await saveScreenshot(page, "homepage-mobile-menu-open.png");

  await navigation.locator('a[href="#directions"]').click();
  await expect(page).toHaveURL(/#directions$/);
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).not.toHaveClass(/is-open/);
});

test("theme switcher changes between light and dark themes", async ({ page }) => {
  await page.goto("./");

  const themeButton = page.locator(".clickai-theme-toggle");
  await expect(themeButton).toBeVisible();
  await themeButton.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await themeButton.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("catalog shows packages, all service anchors and the order section", async ({ page }) => {
  await page.goto("services/");

  await expect(page).toHaveTitle(/Пакеты и услуги/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#packages .card")).toHaveCount(4);
  await expect(page.locator('#services .service[id^="service-"]')).toHaveCount(12);
  await expect(page.locator("#order")).toBeAttached();
  await saveScreenshot(page, "catalog-desktop.png");
});

test("mobile catalog navigation opens and reaches the packages section", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("services/");

  const menuButton = page.locator(".clickai-menu-toggle");
  const navigation = page.locator("#clickai-site-navigation");

  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(navigation).toHaveClass(/is-open/);
  await saveScreenshot(page, "catalog-mobile-menu-open.png");

  await navigation.locator('a[href="#packages"]').click();
  await expect(page).toHaveURL(/#packages$/);
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
});

test("tablet layout does not create horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const route of ["./", "services/", "analysis/competitors/"]) {
    await page.goto(route);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    expect(dimensions.content, `Horizontal overflow on ${route}`).toBeLessThanOrEqual(dimensions.viewport + 4);
  }
  await page.goto("./");
  await saveScreenshot(page, "homepage-tablet.png");
});

test("competitor demo opens and its guided conversation can be started", async ({ page }) => {
  await page.goto("analysis/competitors/");

  await expect(page).toHaveTitle(/Анализ конкурентов/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Разберём конкурентов");
  await expect(page.locator(".info-chip")).toHaveCount(3);
  await expect(page.locator("#answer")).toBeDisabled();
  await saveScreenshot(page, "competitor-demo-before-start.png");

  await page.getByRole("button", { name: "Начать анализ конкурента" }).click();
  await expect(page.locator("#answer")).toBeEnabled();
  await expect(page.locator("#send")).toBeEnabled();
  await expect(page.locator("#messages")).toContainText("восемь коротких вопросов");
});
