import { expect, test } from "@playwright/test";
import {
  installNip07Mock,
  installRemoteSignerMock,
  testPubkey,
} from "./helpers/nostr";

test("connects and disconnects a NIP-07 identity", async ({ page }) => {
  await installNip07Mock(page);
  await page.goto("/it/connect/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await page.getByRole("button", { name: "Usa l’estensione" }).click();
  await expect(
    page.getByRole("heading", { name: "Identità collegata" }),
  ).toBeVisible();
  await expect(page.getByText(`${testPubkey.slice(0, 8)}…`)).toBeVisible();
  await expect(page.getByText("NIP07")).toBeVisible();
  await page.getByRole("button", { name: "Esegui verifica" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Firma valida e round trip NIP-44 completato",
  );
  await page.getByRole("button", { name: "Pubblica lista inbox" }).click();
  await expect(page.getByText("Lista inbox pubblicata su 4 relay")).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Identità collegata" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Disconnetti" }).click();
  await expect(
    page.getByRole("heading", { name: "Remote signer" }),
  ).toBeVisible();
});

test("reconciles a stored NIP-07 session with the active extension account", async ({
  page,
}) => {
  await installNip07Mock(page);
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "satsagency-signer-session",
      JSON.stringify({ type: "nip07", pubkey: "a".repeat(64) }),
    );
  });
  await page.goto("/it/connect/");

  await expect(
    page.getByRole("heading", { name: "Identità collegata" }),
  ).toBeVisible();
  await expect(page.getByText(`${testPubkey.slice(0, 8)}…`)).toBeVisible();
  const storedPubkey = await page.evaluate(
    () =>
      JSON.parse(
        window.localStorage.getItem("satsagency-signer-session") ?? "{}",
      ).pubkey,
  );
  expect(storedPubkey).toBe(testPubkey);
});

test("stops and refreshes the session when the NIP-07 account changes before signing", async ({
  page,
}) => {
  await installNip07Mock(page);
  await page.goto("/it/connect/");
  await page.getByRole("button", { name: "Usa l’estensione" }).click();

  const changedPubkey = "a".repeat(64);
  await page.evaluate((pubkey) => {
    if (!window.nostr) throw new Error("NIP-07 mock missing");
    window.nostr.getPublicKey = async () => pubkey;
  }, changedPubkey);

  await page.getByRole("button", { name: "Esegui verifica" }).click();
  await expect(page.locator(".form-notice[role='alert']")).toContainText(
    "L’account attivo nel signer è cambiato",
  );
  const storedPubkey = await page.evaluate(
    () =>
      JSON.parse(
        window.localStorage.getItem("satsagency-signer-session") ?? "{}",
      ).pubkey,
  );
  expect(storedPubkey).toBe(changedPubkey);
});

test("explains when a NIP-07 extension is missing", async ({ page }) => {
  await page.goto("/it/connect/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await page.getByRole("button", { name: "Usa l’estensione" }).click();
  await expect(page.locator(".form-notice[role='alert']")).toContainText(
    "nos2x",
  );
});

test("connects a remote NIP-46 signer", async ({ page }) => {
  await installRemoteSignerMock(page);
  await page.goto("/it/connect/");
  await page.getByLabel("Bunker URI").fill("bunker://test-signer");
  await page.getByRole("button", { name: "Collega NIP-46" }).click();

  await expect(
    page.getByRole("heading", { name: "Identità collegata" }),
  ).toBeVisible();
  await expect(page.getByText("NIP46")).toBeVisible();
  await page.getByRole("button", { name: "Esegui verifica" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Firma valida e round trip NIP-44 completato",
  );
});

test("restores an Android NIP-55 identity without overstating capabilities", async ({
  page,
}) => {
  await page.goto(`/it/connect/?campaign=draft&nip55=${testPubkey}`);
  await expect(
    page.getByRole("heading", { name: "Identità collegata" }),
  ).toBeVisible();
  await expect(page.getByText("NIP55")).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "firma e cifratura NIP-55 richiedono ancora callback persistenti",
  );
  await expect(
    page.getByRole("button", { name: "Esegui verifica" }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/it\/connect\/\?campaign=draft$/);
  await page.reload();
  await expect(page.getByText("NIP55")).toBeVisible();
});
