import { expect, test } from "@playwright/test";

test("deletes only Sats Agency local browser data", async ({ page }) => {
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem("privacy-test-seeded")) {
      window.localStorage.setItem("satsagency-theme", "dark");
      window.localStorage.setItem("satsagency-campaign-draft", "{}");
      window.localStorage.setItem("unrelated-application", "keep");
      window.sessionStorage.setItem("privacy-test-seeded", "true");
    }
  });
  await page.goto("/it/privacy/");

  await page.getByRole("button", { name: "Cancella dati locali" }).click();
  await expect(
    page.getByText(/L’operazione disconnetterà il signer/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Conferma cancellazione" })
    .click();
  await expect(page.getByRole("heading", { name: "Privacy essenziale" }))
    .toBeVisible();

  const storage = await page.evaluate(() => ({
    satsAgencyKeys: Object.keys(window.localStorage).filter((key) =>
      key.startsWith("satsagency-"),
    ),
    unrelated: window.localStorage.getItem("unrelated-application"),
  }));
  expect(storage.satsAgencyKeys).toEqual([]);
  expect(storage.unrelated).toBe("keep");
});
