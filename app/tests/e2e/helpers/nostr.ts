import type { Page } from "@playwright/test";
import {
  finalizeEvent,
  getPublicKey,
  nip44,
  type EventTemplate,
} from "nostr-tools";
import { seedE2EData } from "./data";

export const testPubkey =
  "e493dbf1c10d80f3581e4904930b1404cc6c13900ee0758474fa94abe8c4cd13";

export async function installRemoteSignerMock(page: Page) {
  const secretKey = new Uint8Array(32);
  secretKey[31] = 4;
  await page.exposeFunction(
    "__e2eGetPublicKey",
    async () => getPublicKey(secretKey),
  );
  await page.exposeFunction(
    "__e2eSignEvent",
    async (event: EventTemplate) => finalizeEvent(event, secretKey),
  );
  await page.exposeFunction(
    "__e2eEncrypt",
    async (pubkey: string, plaintext: string) =>
      nip44.v2.encrypt(
        plaintext,
        nip44.v2.utils.getConversationKey(secretKey, pubkey),
      ),
  );
  await page.exposeFunction(
    "__e2eDecrypt",
    async (pubkey: string, ciphertext: string) =>
      nip44.v2.decrypt(
        ciphertext,
        nip44.v2.utils.getConversationKey(secretKey, pubkey),
      ),
  );
  await page.addInitScript(() => {
    const bridge = window as typeof window & {
      __e2eGetPublicKey(): Promise<string>;
      __e2eSignEvent(event: EventTemplate): Promise<ReturnType<typeof finalizeEvent>>;
      __e2eEncrypt(pubkey: string, plaintext: string): Promise<string>;
      __e2eDecrypt(pubkey: string, ciphertext: string): Promise<string>;
    };
    window.__satsagencyE2ESigner = {
      getPublicKey: () => bridge.__e2eGetPublicKey(),
      signEvent: (event) => bridge.__e2eSignEvent(event),
      encrypt: (pubkey, plaintext) =>
        bridge.__e2eEncrypt(pubkey, plaintext),
      decrypt: (pubkey, ciphertext) =>
        bridge.__e2eDecrypt(pubkey, ciphertext),
    };
  });
}

export async function installNip07Mock(
  page: Page,
  pubkey: string = testPubkey,
) {
  if (pubkey === testPubkey) {
    await page.exposeFunction(
      "__signTestEvent",
      async (event: EventTemplate) => {
        const secretKey = new Uint8Array(32);
        secretKey[31] = 4;
        return finalizeEvent(event, secretKey);
      },
    );
  }
  await page.addInitScript(
    ({ mockPubkey, signingPubkey }) => {
      window.nostr = {
        async getPublicKey() {
          return mockPubkey;
        },
        async signEvent(event) {
          window.localStorage.setItem(
            "satsagency-e2e-last-sign-template",
            JSON.stringify(event),
          );
          if (mockPubkey === signingPubkey) {
            const testWindow = window as typeof window & {
              __signTestEvent(template: typeof event): Promise<
                typeof event & { pubkey: string; id: string; sig: string }
              >;
            };
            return testWindow.__signTestEvent(event);
          }
          return {
            ...event,
            pubkey: mockPubkey,
            id: "b".repeat(64),
            sig: "c".repeat(128),
          };
        },
        nip44: {
          async encrypt(_recipient, plaintext) {
            return `encrypted:${btoa(plaintext)}`;
          },
          async decrypt(_sender, ciphertext) {
            return atob(ciphertext.replace("encrypted:", ""));
          },
        },
      };
    },
    { mockPubkey: pubkey, signingPubkey: testPubkey },
  );
}

export async function seedNip07Session(
  page: Page,
  pubkey: string = testPubkey,
) {
  await seedE2EData(page);
  await installNip07Mock(page, pubkey);
  await page.addInitScript(
    ({ mockPubkey }) => {
      window.localStorage.setItem(
        "satsagency-signer-session",
        JSON.stringify({ type: "nip07", pubkey: mockPubkey }),
      );
    },
    { mockPubkey: pubkey },
  );
}
