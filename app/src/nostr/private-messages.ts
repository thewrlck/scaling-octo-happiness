import {
  SimplePool,
  getEventHash,
  verifyEvent,
  type Event,
  type UnsignedEvent,
} from "nostr-tools";
import { resolveDmRelays } from "./dm-relays";

export type PrivateMessage<T = unknown> = {
  wrapId: string;
  sender: string;
  recipient: string;
  subject?: string;
  createdAt: number;
  payload: T;
};

export async function unwrapPrivateMessage<T>(
  wrap: Event,
  recipientPubkey: string,
  decrypt: (pubkey: string, ciphertext: string) => Promise<string>,
  parsePayload: (payload: unknown) => T = (payload) => payload as T,
): Promise<PrivateMessage<T>> {
  if (wrap.kind !== 1059 || !verifyEvent(wrap)) {
    throw new Error("INVALID_GIFT_WRAP");
  }
  const wrapRecipients = wrap.tags
    .filter(([name]) => name === "p")
    .map(([, pubkey]) => pubkey);
  if (
    wrapRecipients.length !== 1 ||
    wrapRecipients[0] !== recipientPubkey
  ) {
    throw new Error("WRONG_RECIPIENT");
  }

  const seal = JSON.parse(await decrypt(wrap.pubkey, wrap.content)) as Event;
  if (seal.kind !== 13 || seal.tags.length !== 0 || !verifyEvent(seal)) {
    throw new Error("INVALID_SEAL");
  }

  const rumor = JSON.parse(
    await decrypt(seal.pubkey, seal.content),
  ) as UnsignedEvent & { id: string };
  const rumorRecipients = rumor.tags
    .filter(([name]) => name === "p")
    .map(([, pubkey]) => pubkey);
  const subjects = rumor.tags
    .filter(([name]) => name === "subject")
    .map(([, subject]) => subject);
  if (
    rumor.pubkey !== seal.pubkey ||
    rumor.kind !== 14 ||
    getEventHash(rumor) !== rumor.id ||
    rumorRecipients.length !== 1 ||
    rumorRecipients[0] !== recipientPubkey ||
    subjects.length > 1
  ) {
    throw new Error("INVALID_RUMOR");
  }

  return {
    wrapId: wrap.id,
    sender: rumor.pubkey,
    recipient: recipientPubkey,
    subject: subjects[0],
    createdAt: rumor.created_at,
    payload: parsePayload(JSON.parse(rumor.content)),
  };
}

export async function fetchPrivateMessages<T>(
  recipientPubkey: string,
  relays: readonly string[],
  decrypt: (pubkey: string, ciphertext: string) => Promise<string>,
  parsePayload: (payload: unknown) => T,
): Promise<PrivateMessage<T>[]> {
  const pool = new SimplePool();
  try {
    const wraps = await pool.querySync(
      [...relays],
      { kinds: [1059], "#p": [recipientPubkey], limit: 200 },
      { maxWait: 5000 },
    );
    const results = await Promise.allSettled(
      wraps.map((wrap) =>
        unwrapPrivateMessage<T>(
          wrap,
          recipientPubkey,
          decrypt,
          parsePayload,
        ),
      ),
    );
    return results
      .filter(
        (result): result is PromiseFulfilledResult<PrivateMessage<T>> =>
          result.status === "fulfilled",
      )
      .map((result) => result.value)
      .sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    pool.close([...relays]);
  }
}

export async function fetchInboxMessages<T>(
  recipientPubkey: string,
  decrypt: (pubkey: string, ciphertext: string) => Promise<string>,
  parsePayload: (payload: unknown) => T,
) {
  return fetchPrivateMessages(
    recipientPubkey,
    await resolveDmRelays(recipientPubkey),
    decrypt,
    parsePayload,
  );
}

export async function subscribeInboxMessages<T>(
  recipientPubkey: string,
  decrypt: (pubkey: string, ciphertext: string) => Promise<string>,
  parsePayload: (payload: unknown) => T,
  onMessage: (message: PrivateMessage<T>, live: boolean) => void,
) {
  const relays = await resolveDmRelays(recipientPubkey);
  const pool = new SimplePool();
  const seen = new Set<string>();
  let live = false;
  const subscription = pool.subscribeMany(
    relays,
    {
      kinds: [1059],
      "#p": [recipientPubkey],
    },
    {
      oneose() {
        live = true;
      },
      onevent(event) {
        if (seen.has(event.id)) return;
        seen.add(event.id);
        const receivedLive = live;
        void unwrapPrivateMessage(
          event,
          recipientPubkey,
          decrypt,
          parsePayload,
        )
          .then((message) => onMessage(message, receivedLive))
          .catch(() => undefined);
      },
    },
  );
  return () => {
    subscription.close();
    pool.close(relays);
  };
}
