import { expect, test } from "@playwright/test";

test("defaults to English and remembers a language switch", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("heading", {
      name: /The value of Bitcoin communities, visible/i,
    }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Switch to Italiano" }).click();
  await expect(page).toHaveURL(/\/it\/$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/it\/$/);
});

test("renders the Italian landing page and navigates to communities", async ({
  page,
}) => {
  await page.goto("/it/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await expect(
    page.getByRole("heading", {
      name: /Il valore delle community Bitcoin, visibile/i,
    }),
  ).toBeVisible();
  await expect(page.getByText("Identità firmate")).toBeVisible();

  await page.getByRole("link", { name: "Esplora le community" }).click();
  await expect(page).toHaveURL(/\/it\/communities\/$/);
  await expect(
    page.getByRole("heading", { name: "Community verificate" }),
  ).toBeVisible();
});

test("switches language and persists the dark theme", async ({ page }) => {
  await page.goto("/it/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await page.getByRole("link", { name: "Switch to English" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(
    page.getByRole("heading", {
      name: /The value of Bitcoin communities, visible/i,
    }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("opens the mobile navigation", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"), "Mobile-only behavior");
  await page.goto("/it/");
  await page.locator("summary[aria-label='Apri menu']").click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(page).toHaveURL(/\/it\/dashboard\/$/);
});
