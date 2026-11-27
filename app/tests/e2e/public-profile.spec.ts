import { expect, test } from "@playwright/test";

test("renders rich media and indexable metadata for a verified profile", async ({
  page,
}) => {
  await page.goto("/it/community/bitpolito-public-79be667e/");

  await expect(
    page.getByRole("heading", { name: "BitPolito Public" }),
  ).toBeVisible();
  await expect(page.getByText("Verified", { exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "index, follow",
  );
  await expect(
    page.getByRole("img", { name: "Logo BitPolito Public" }),
  ).toHaveAttribute(
    "src",
    "https://cdn.example.com/bitpolito-logo.png",
  );
  await expect(
    page.getByRole("img", { name: "Evento BitPolito Public" }),
  ).toHaveAttribute(
    "src",
    "https://cdn.example.com/bitpolito-cover.jpg",
  );
  await expect(page.getByRole("link", { name: "Visita il sito" }))
    .toHaveAttribute("href", "https://example.com/bitpolito");
  await expect(page.getByText(/hello@example\.com/)).toBeVisible();
});

test("keeps an unverified public profile accessible but noindex", async ({
  page,
}) => {
  await page.goto(
    "/en/community/bitcoin-valley-preview-c6047f94/",
  );

  await expect(
    page.getByRole("heading", { name: "Bitcoin Valley Preview" }),
  ).toBeVisible();
  await expect(page.getByText("Unverified", { exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, follow",
  );
});
