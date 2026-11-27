import { expect, test } from "@playwright/test";
import { seedNip07Session, testPubkey } from "./helpers/nostr";
import { demoCommunities } from "../../src/fixtures/communities";

const agencyPubkey =
  "7bf11759234327193da2da99a6ef1c3bab99f9aa8a044057ff9ec554e60478bc";

test("rejects a non-Agency identity", async ({ page }) => {
  await seedNip07Session(page, testPubkey);
  await page.goto("/it/dashboard/agency/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(
    page.getByRole("heading", { name: "Identità non autorizzata" }),
  ).toBeVisible();
});

test("does not authorize an identity-only NIP-55 callback as Agency", async ({
  page,
}) => {
  await page.goto(`/it/dashboard/agency/?nip55=${agencyPubkey}`);
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(
    page.getByRole("heading", { name: "Identità non autorizzata" }),
  ).toBeVisible();
  await expect(page.getByText("Identità ufficiale verificata")).toHaveCount(0);
});

test("recognizes the official Sats Agency identity", async ({ page }) => {
  await seedNip07Session(page, agencyPubkey);
  await page.goto("/it/dashboard/agency/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(page.getByText("Identità ufficiale verificata")).toBeVisible();

  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByText(/c6047f9441… · verificata/)).toBeVisible();
  await page.getByRole("link", { name: "Esamina dati" }).first().click();
  await expect(
    page.getByRole("heading", { name: "BitPolito", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(demoCommunities[0].description)).toBeVisible();
  await expect(page.getByText("Meetup universitario")).toBeVisible();
  await expect(page.getByText("2400 follower")).toBeVisible();
  await expect(page.getByText(demoCommunities[0].pubkey)).toBeVisible();
  await page.getByRole("button", { name: "Verifica profilo" }).click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Attestazione pubblicata su 3 relay",
  );
  await expect(
    page.getByRole("button", { name: "Verificata" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Sospendi verifica" }).click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Attestazione sospesa su 3 relay",
  );
  await expect(page.getByRole("button", { name: "Verifica profilo" })).toBeEnabled();

  await page.goto("/it/dashboard/agency/");
  await page
    .getByRole("tab", { name: /Campagne ricevute/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lightning launch" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Inoltra proposta" })
    .first()
    .click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Proposta cifrata inoltrata",
  );
  await expect(page.getByRole("button", { name: "Inoltrata" })).toBeDisabled();

  await expect(
    page.getByText("Possiamo anticipare il primo meetup?"),
  ).toBeVisible();
  await expect(page.getByText(/BitPolito · 60% · accettata/)).toBeVisible();
  await expect(
    page.getByText("Possiamo confermare la venue entro venerdì."),
  ).toBeVisible();
  await page
    .getByLabel("Messaggio community BitPolito")
    .fill("Perfetto, aggiorniamo la timeline.");
  await page
    .getByRole("button", { name: "Invia messaggio a BitPolito" })
    .click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Messaggio cifrato inviato a BitPolito",
  );
  await expect(
    page.getByText("Perfetto, aggiorniamo la timeline."),
  ).toBeVisible();

  await page
    .getByLabel("Nota allo sponsor")
    .fill("Il brief è ora in revisione.");
  await page.getByRole("button", { name: "Invia aggiornamento" }).click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Aggiornamento cifrato inviato",
  );

  await page
    .getByLabel("Risposta sponsor Lightning launch")
    .fill("Sì, verifichiamo il calendario.");
  await page.getByRole("button", { name: "Invia risposta sponsor" }).click();
  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Messaggio cifrato inviato allo sponsor",
  );
  await expect(
    page.getByText("Sì, verifichiamo il calendario."),
  ).toBeVisible();
});

test("remembers proposals already forwarded after reload", async ({ page }) => {
  await seedNip07Session(page, agencyPubkey);
  await page.goto("/it/dashboard/agency/");
  await page.getByRole("tab", { name: /Campagne ricevute/ }).click();
  await page
    .getByRole("button", { name: "Inoltra proposta" })
    .first()
    .click();
  await page.reload();
  await page.getByRole("tab", { name: /Campagne ricevute/ }).click();

  await expect(
    page.getByRole("button", { name: "Inoltrata" }).first(),
  ).toBeDisabled();
});
