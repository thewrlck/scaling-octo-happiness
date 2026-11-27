import { expect, test } from "@playwright/test";
import { seedNip07Session, testPubkey } from "./helpers/nostr";

const agencyPubkey =
  "7bf11759234327193da2da99a6ef1c3bab99f9aa8a044057ff9ec554e60478bc";
const incomingId = "11111111-1111-4111-8111-111111111111";
const outgoingId = "22222222-2222-4222-8222-222222222222";

test("shows unread notifications and Messenger-style read states", async ({
  page,
}) => {
  await seedNip07Session(page);
  await page.addInitScript(
    ({ agency, community, incoming, outgoing }) => {
      window.localStorage.setItem(
        "satsagency-e2e-chat",
        JSON.stringify({
          messages: [
            {
              wrapId: "1".repeat(64),
              sender: agency,
              recipient: community,
              subject: "satsagency:chat-message:v1",
              createdAt: 1_795_564_900,
              payload: {
                schema: "satsagency.chat-message",
                version: 1,
                id: incoming,
                conversationId: `satsagency:${community}`,
                recipientPubkey: community,
                text: "Ciao, abbiamo ricevuto il tuo profilo.",
                sentAt: 1_795_564_900,
              },
            },
            {
              wrapId: "2".repeat(64),
              sender: community,
              recipient: community,
              subject: "satsagency:chat-message:v1",
              createdAt: 1_795_564_910,
              payload: {
                schema: "satsagency.chat-message",
                version: 1,
                id: outgoing,
                conversationId: `satsagency:${community}`,
                recipientPubkey: agency,
                text: "Grazie, resto in attesa.",
                sentAt: 1_795_564_910,
              },
            },
            {
              wrapId: "3".repeat(64),
              sender: agency,
              recipient: community,
              subject: "satsagency:chat-read:v1",
              createdAt: 1_795_564_920,
              payload: {
                schema: "satsagency.chat-read",
                version: 1,
                conversationId: `satsagency:${community}`,
                messageId: outgoing,
                readAt: 1_795_564_920,
              },
            },
          ],
        }),
      );
    },
    {
      agency: agencyPubkey,
      community: testPubkey,
      incoming: incomingId,
      outgoing: outgoingId,
    },
  );
  await page.goto("/it/");

  await expect(page.getByLabel("Notifiche").getByText("1")).toBeVisible();
  await page.getByLabel("Notifiche").click();
  await expect(page.getByText("1 messaggi da leggere")).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Notifiche" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Sats Agency Nuovo messaggio privato/ })
    .click();
  await expect(page).toHaveURL(/\/it\/$/);
  await expect(page.getByRole("dialog", { name: "Chat" })).toBeVisible();

  await expect(
    page.getByText("Ciao, abbiamo ricevuto il tuo profilo."),
  ).toBeVisible();
  await expect(
    page.getByText("Grazie, resto in attesa.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/· Letto/)).toBeVisible();
  await expect(page.getByLabel("Notifiche").getByText("1")).toHaveCount(0);

  await page.getByLabel("Nuovo messaggio").fill("Quando avremo novità?");
  await page.getByRole("button", { name: "Invia messaggio" }).click();
  await expect(
    page.getByText("Quando avremo novità?", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/· Inviato/)).toBeVisible();

  await page.getByRole("button", { name: "Chiudi messaggi" }).click();
  await expect(page.getByRole("dialog", { name: "Chat" })).toHaveCount(0);
  await page.getByRole("button", { name: "Apri chat" }).click();
  await expect(page.getByRole("dialog", { name: "Chat" })).toBeVisible();
});

test("Agency can contact unverified communities and sponsors", async ({
  page,
}) => {
  const sponsor = "d".repeat(64);
  await seedNip07Session(page, agencyPubkey);
  await page.addInitScript(
    ({ agency, sponsorPubkey }) => {
      window.localStorage.setItem(
        "satsagency-e2e-chat",
        JSON.stringify({
          messages: [
            {
              wrapId: "4".repeat(64),
              sender: sponsorPubkey,
              recipient: agency,
              subject: "satsagency:chat-message:v1",
              createdAt: 1_795_564_930,
              payload: {
                schema: "satsagency.chat-message",
                version: 1,
                id: "33333333-3333-4333-8333-333333333333",
                conversationId: `satsagency:${sponsorPubkey}`,
                recipientPubkey: agency,
                text: "Vorrei informazioni sulla campagna.",
                sentAt: 1_795_564_930,
              },
            },
          ],
        }),
      );
    },
    { agency: agencyPubkey, sponsorPubkey: sponsor },
  );
  await page.goto("/it/dashboard/messages/");

  await expect(page.getByRole("button", { name: /BitPolito/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Acme Bitcoin/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /dddddddddddd…/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /BitPolito/ }).click();
  await page.getByLabel("Nuovo messaggio").fill("Possiamo parlare del profilo.");
  await page.getByRole("button", { name: "Invia messaggio" }).click();
  await expect(
    page.getByText("Possiamo parlare del profilo.", { exact: true }),
  ).toBeVisible();
});
