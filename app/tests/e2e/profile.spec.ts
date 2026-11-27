import { expect, test } from "@playwright/test";
import { seedNip07Session, testPubkey } from "./helpers/nostr";
import { demoCommunities } from "../../src/fixtures/communities";

test("creates, signs and publishes a community profile", async ({ page }) => {
  await seedNip07Session(page);
  await page.goto("/it/dashboard/community/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await page.getByLabel("Nome community").fill("Bitcoin Test");
  await page.getByLabel("Slug").fill("bitcoin-test");
  await page
    .getByLabel("Summary")
    .fill("Community Bitcoin italiana dedicata a formazione e meetup.");
  await page
    .getByLabel("Descrizione")
    .fill(
      "Una community Bitcoin-only che organizza incontri, workshop e contenuti educativi per il territorio.",
    );
  await page.getByLabel("Città").fill("Milano");
  await page
    .getByLabel("Categorie, separate da virgola")
    .fill("Education, Meetup");
  await page.getByLabel("Sito web").fill("https://example.com/community");
  await page.getByLabel("Contatto pubblico").fill("hello@example.com");
  await page.getByLabel("File logo").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from("test-logo"),
  });
  await expect(page.getByRole("status")).toContainText(
    "Media caricato su Blossom",
  );
  await expect(page.getByLabel("Logo URL")).toHaveValue(
    /https:\/\/blossom\.test\/.+\.png/,
  );
  await page.getByLabel("Nome canale").fill("Meetup mensile");
  await page.getByLabel("Tipo").selectOption("meetup");
  await page.getByLabel("Mode").selectOption("offline");
  await page.getByLabel("Reach").fill("120");
  await page.getByLabel("Unità").fill("partecipanti");

  await page.getByRole("button", { name: "Firma e pubblica" }).click();

  await expect(
    page.getByText("Profilo firmato e pubblicato su 3 relay", {
      exact: false,
    }),
  ).toContainText(
    "Profilo firmato e pubblicato su 3 relay",
  );
  const publishedProfile = await page.evaluate(() => {
    const template = JSON.parse(
      window.localStorage.getItem(
        "satsagency-e2e-last-sign-template",
      ) ?? "{}",
    );
    return JSON.parse(template.content);
  });
  expect(publishedProfile).toMatchObject({
    pubkey: testPubkey,
    website: "https://example.com/community",
    publicContact: "hello@example.com",
  });
});

test("protects the profile editor when no signer is connected", async ({
  page,
}) => {
  await page.goto("/it/dashboard/community/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(
    page.getByRole("heading", {
      name: "Collega la tua identità per continuare",
    }),
  ).toBeVisible();
});

test("restores the signed profile while verification is pending", async ({
  page,
}) => {
  await seedNip07Session(page);
  await page.addInitScript(
    ({ profile }) => {
      window.localStorage.setItem(
        "satsagency-e2e-published-community-profile",
        JSON.stringify({
          profile,
          status: "pending",
        }),
      );
    },
    {
      profile: {
        ...demoCommunities[0],
        pubkey: testPubkey,
        verified: false,
        eventId: "9".repeat(64),
        createdAt: 1_795_564_800,
      },
    },
  );
  await page.goto("/it/dashboard/community/");

  await expect(page.getByLabel("Nome community")).toHaveValue(
    demoCommunities[0].name,
  );
  await expect(page.getByLabel("Descrizione")).toHaveValue(
    demoCommunities[0].description,
  );
  await expect(page.getByText("In attesa di verifica")).toBeVisible();
  await expect(page.getByText(/Evento: 999999999999…/)).toBeVisible();
});

test("receives and accepts an encrypted Agency proposal", async ({ page }) => {
  await seedNip07Session(page, demoCommunities[0].pubkey);
  await page.goto("/it/dashboard/community/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await expect(
    page.getByRole("heading", { name: "Proposte da Sats Agency" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lightning launch" }),
  ).toBeVisible();
  await expect(
    page.getByText("Il primo meetup può essere anticipato di una settimana?"),
  ).toBeVisible();
  await page
    .getByLabel("Messaggio proposta Lightning launch")
    .fill("Sì, la nuova data è disponibile.");
  await page
    .getByRole("button", { name: "Invia messaggio proposta" })
    .click();
  await expect(page.locator(".community-inbox [role='status']")).toContainText(
    "Messaggio cifrato inviato",
  );
  await expect(
    page.getByText("Sì, la nuova data è disponibile."),
  ).toBeVisible();

  await page.getByRole("button", { name: "Accetta" }).click();
  await expect(page.locator(".community-inbox [role='status']")).toContainText(
    "proposta accettata",
  );
  await expect(page.getByText("Accettata", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Accettata", { exact: true })).toBeVisible();
});
