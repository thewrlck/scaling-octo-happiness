import { expect, test } from "@playwright/test";
import { seedE2EData } from "./helpers/data";

test("filters communities and starts a multi-community campaign", async ({
  page,
}) => {
  await seedE2EData(page);
  await page.goto("/it/communities/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByRole("searchbox", { name: "Cerca community" }).fill("podcast");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "Satoshi Spritz" }),
  ).toBeVisible();

  await page.getByRole("searchbox", { name: "Cerca community" }).fill("");
  const addButtons = page.getByRole("button", {
    name: "Aggiungi alla campagna",
  });
  await addButtons.nth(0).click();
  await addButtons.nth(0).click();

  await expect(page.getByText("2 community selezionate")).toBeVisible();
  await page.getByRole("button", { name: "Crea campagna" }).click();
  await expect(page).toHaveURL(/\/it\/dashboard\/campaigns\/new\/$/);
});

test("opens details for a newly verified relay profile", async ({ page }) => {
  await seedE2EData(page);
  await page.addInitScript(() => {
    const profiles = JSON.parse(
      window.localStorage.getItem("satsagency-e2e-profiles") ?? "[]",
    ) as Array<Record<string, unknown>>;
    if (profiles[0]) profiles[0].pubkey = "f".repeat(64);
    window.localStorage.setItem(
      "satsagency-e2e-profiles",
      JSON.stringify(profiles),
    );
  });
  await page.goto("/it/communities/");

  await page
    .getByRole("article")
    .filter({ hasText: "BitPolito" })
    .getByRole("link", { name: "Vedi profilo" })
    .click();
  await expect(page).toHaveURL(/\/it\/community\/\?event=1{64}$/);
  await expect(
    page.getByRole("heading", { name: "BitPolito", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Community universitaria dedicata all'educazione Bitcoin, con incontri, workshop tecnici e contenuti online.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Meetup universitario")).toBeVisible();
});

test("keeps the current route when switching language", async ({ page }) => {
  await page.goto("/it/communities/");
  await page.getByRole("link", { name: "Switch to English" }).click();
  await expect(page).toHaveURL(/\/en\/communities\/$/);
  await expect(
    page.getByRole("heading", { name: "Verified communities" }),
  ).toBeVisible();
});
