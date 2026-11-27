import { expect, test } from "@playwright/test";
import { demoCommunities } from "./helpers/data";
import { seedNip07Session } from "./helpers/nostr";
import type { CampaignPayload } from "../../src/schemas/campaign";

test("builds, prices, allocates and encrypts a campaign", async ({ page }) => {
  await seedNip07Session(page);
  await page.addInitScript(
    ({ profiles }) => {
      window.localStorage.setItem(
        "satsagency-campaign-selection",
        JSON.stringify(profiles),
      );
    },
    { profiles: demoCommunities.slice(0, 2) },
  );

  await page.goto("/it/dashboard/campaigns/new/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");

  await page.getByLabel("Azienda").fill("Acme Bitcoin");
  await page.getByLabel("Contatto").fill("sponsor@example.com");
  await page.getByLabel("Titolo campagna").fill("Lightning launch");
  await page
    .getByLabel("Obiettivo e deliverable")
    .fill("Promuovere il lancio con due meetup e contenuti editoriali.");
  await page.getByRole("spinbutton", { name: "Sats" }).fill("5000000");
  await page.getByRole("button", { name: "Calcola EUR" }).click();
  await expect(page.getByRole("status")).toContainText(/3\.?000,00/);

  await page
    .getByRole("checkbox", { name: "Nostr · online" })
    .uncheck();
  await page
    .getByRole("checkbox", { name: "Meetup universitario · offline" })
    .uncheck();
  await expect(page.getByText("Seleziona almeno un canale.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Firma e invia" }),
  ).toBeDisabled();
  await page
    .getByRole("checkbox", { name: "Meetup universitario · offline" })
    .check();

  await page.getByLabel("Definisco le percentuali").check();
  await page.getByLabel("Allocazione BitPolito").fill("70");
  await expect(page.getByText("Totale: 120%")).toBeVisible();
  await expect(page.getByRole("button", { name: "Firma e invia" })).toBeDisabled();

  await page.getByLabel("Allocazione Bitcoin Valley").fill("30");
  await expect(page.getByText("Totale: 100%")).toBeVisible();
  await page.getByRole("button", { name: "Firma e invia" }).click();

  await expect(page.locator(".form-notice[role='status']")).toContainText(
    "Campagna cifrata e inviata a Sats Agency",
  );
  const storedCampaign = await page.evaluate(() => {
    const items = JSON.parse(
      window.localStorage.getItem("satsagency-campaigns") ?? "[]",
    ) as CampaignPayload[];
    return items[0];
  });
  expect(storedCampaign.communities).toMatchObject([
    {
      pubkey: demoCommunities[0].pubkey,
      name: demoCommunities[0].name,
      channels: ["meetup"],
    },
    {
      pubkey: demoCommunities[1].pubkey,
      name: demoCommunities[1].name,
      channels: demoCommunities[1].channels.map((channel) => channel.id),
    },
  ]);

  await page.goto("/it/dashboard/campaigns/");
  await expect(
    page.getByRole("heading", { name: "Lightning launch" }),
  ).toBeVisible();
  await expect(page.getByText("Inviata", { exact: true })).toBeVisible();
});

test("removes an unwanted community from the campaign", async ({ page }) => {
  await seedNip07Session(page);
  await page.addInitScript(
    ({ profiles }) => {
      if (!window.localStorage.getItem("satsagency-campaign-selection")) {
        window.localStorage.setItem(
          "satsagency-campaign-selection",
          JSON.stringify(profiles),
        );
      }
    },
    { profiles: demoCommunities.slice(0, 2) },
  );
  await page.goto("/it/dashboard/campaigns/new/");

  await page
    .getByRole("button", { name: `Rimuovi ${demoCommunities[1].name}` })
    .click();
  await expect(
    page.getByText(demoCommunities[1].name, { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(demoCommunities[0].name, { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText(demoCommunities[1].name, { exact: true }),
  ).toHaveCount(0);
});

test("restores a local campaign draft after reload", async ({ page }) => {
  await seedNip07Session(page);
  await page.addInitScript(
    ({ profiles }) => {
      if (!window.localStorage.getItem("satsagency-campaign-selection")) {
        window.localStorage.setItem(
          "satsagency-campaign-selection",
          JSON.stringify(profiles),
        );
      }
    },
    { profiles: demoCommunities.slice(0, 1) },
  );
  await page.goto("/it/dashboard/campaigns/new/");

  await page.getByLabel("Azienda").fill("Draft sponsor");
  await page.getByLabel("Contatto").fill("draft@example.com");
  await page.getByLabel("Titolo campagna").fill("Draft campaign");
  await page
    .getByLabel("Obiettivo e deliverable")
    .fill("Questa bozza deve sopravvivere al reload della pagina.");
  await page.getByRole("spinbutton", { name: "Sats" }).fill("21000");
  await page
    .getByRole("checkbox", { name: "Nostr · online" })
    .uncheck();
  await page.reload();

  await expect(page.getByLabel("Azienda")).toHaveValue("Draft sponsor");
  await expect(page.getByLabel("Contatto")).toHaveValue(
    "draft@example.com",
  );
  await expect(page.getByLabel("Titolo campagna")).toHaveValue(
    "Draft campaign",
  );
  await expect(page.getByRole("spinbutton", { name: "Sats" })).toHaveValue(
    "21000",
  );
  await expect(
    page.getByRole("checkbox", { name: "Nostr · online" }),
  ).not.toBeChecked();
});

test("shows Agency updates and sends an encrypted sponsor message", async ({
  page,
}) => {
  await seedNip07Session(page);
  const campaign: CampaignPayload = {
    schema: "satsagency.campaign",
    version: 1,
    id: "campaign-demo",
    createdAt: 1_795_564_800,
    sponsor: { company: "Acme Bitcoin", contact: "sponsor@example.com" },
    title: "Lightning launch",
    objective: "Meetup activation and editorial content for a product launch.",
    budget: { sats: 5_000_000, fiatAmount: 3_000, fiatCurrency: "EUR" },
    allocationMode: "agency",
    communities: [
      {
        pubkey: demoCommunities[0].pubkey,
        name: demoCommunities[0].name,
        channels: ["meetup"],
        status: "pending",
      },
    ],
    status: "submitted",
  };
  await page.addInitScript(
    ({ item }) =>
      window.localStorage.setItem(
        "satsagency-campaigns",
        JSON.stringify([item]),
      ),
    { item: campaign },
  );

  await page.goto("/it/dashboard/campaigns/");
  await expect(page.getByText("In revisione", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Sats Agency ha iniziato la revisione del brief."),
  ).toBeVisible();

  await page
    .getByLabel("Messaggio campagna Lightning launch")
    .fill("Possiamo anticipare il primo meetup?");
  await page.getByRole("button", { name: "Invia messaggio" }).click();
  await expect(page.locator(".campaign-history [role='status']")).toContainText(
    "Messaggio cifrato inviato",
  );
  await expect(
    page.getByText("Possiamo anticipare il primo meetup?"),
  ).toBeVisible();
});
