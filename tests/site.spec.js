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


test("all twelve individual service cards lead to the order section", async ({ page }) => {
  await page.goto("services/");
  const actions = page.locator("#services .service-action");
  await expect(actions).toHaveCount(12);

  for (let index = 0; index < 12; index++) {
    await expect(actions.nth(index)).toHaveAttribute("href", "#order");
    await actions.nth(index).click();
    await expect(page).toHaveURL(/#order$/);
    await expect(page.locator("#order")).toBeAttached();
  }
});

test("problem shortcuts point to existing service cards", async ({ page }) => {
  await page.goto("services/");
  const shortcuts = page.locator(".problem");
  const count = await shortcuts.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index++) {
    const href = await shortcuts.nth(index).getAttribute("href");
    expect(href).toMatch(/^#service-[a-z-]+$/);
    await expect(page.locator(href)).toHaveCount(1);
    await shortcuts.nth(index).click();
    await expect(page).toHaveURL(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
  }
});

test("mobile pages at 390px have no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["./", "services/", "analysis/competitors/"]) {
    await page.goto(route);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    expect(dimensions.document, `Document overflow on ${route}`).toBeLessThanOrEqual(dimensions.viewport + 4);
    expect(dimensions.body, `Body overflow on ${route}`).toBeLessThanOrEqual(dimensions.viewport + 4);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("competitor demo completes all eight stages, shows a report and can restart", async ({ page }) => {
  await page.goto("analysis/competitors/");
  await page.getByRole("button", { name: "Начать анализ конкурента" }).click();

  const answers = [
    "Компания Альфа, сайт alpha.example",
    "Хочу понять, чем отличается предложение конкурента",
    "Услуги от 5000 рублей, есть несколько тарифов",
    "Связаться можно через форму на сайте",
    "Публикуют материалы во ВКонтакте и Telegram",
    "На сайте указаны адрес и перечень услуг",
    "Предполагаю, что основной канал — рекомендации клиентов",
    "Всё верно, данные предварительные"
  ];

  for (const answer of answers) {
    await page.locator("#answer").fill(answer);
    await page.locator("#send").click();
  }

  await expect(page.locator("#report")).toBeVisible();
  await expect(page.locator("#reportBody")).toContainText("Компания Альфа");
  await expect(page.locator("#reportBody")).toContainText("Подтверждённые факты и источники");
  await expect(page.locator("#reportBody")).toContainText("Ограничения и следующий шаг");
  await expect(page.locator("#answer")).toBeDisabled();

  await page.locator("#restart").click();
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#answer")).toBeDisabled();
  await expect(page.locator("#messages")).toContainText("Здравствуйте! Я помощник КЛИКАЙ AI.");
});

test("theme switcher works on the catalog and competitor demo", async ({ page }) => {
  for (const route of ["services/", "analysis/competitors/"]) {
    await page.goto(route);
    const themeButton = page.locator(".clickai-theme-toggle");
    await expect(themeButton).toBeVisible();
    await themeButton.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await themeButton.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
});

test("main pages load without uncaught JavaScript errors", async ({ page }) => {
  for (const route of ["./", "services/", "analysis/competitors/"]) {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    expect(errors, `Uncaught JavaScript errors on ${route}`).toEqual([]);
    page.removeAllListeners("pageerror");
  }
});
