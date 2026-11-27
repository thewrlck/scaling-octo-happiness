import { beforeEach, describe, expect, it, vi } from "vitest";

const pool = vi.hoisted(() => ({
  filter: undefined as Record<string, unknown> | undefined,
  params: undefined as { oneose?: () => void } | undefined,
  close: vi.fn(),
  subscriptionClose: vi.fn(),
}));

vi.mock("nostr-tools", async (importOriginal) => {
  const actual = await importOriginal<typeof import("nostr-tools")>();
  return {
    ...actual,
    SimplePool: class {
      subscribeMany(
        _relays: string[],
        filter: Record<string, unknown>,
        params: { oneose?: () => void },
      ) {
        pool.filter = filter;
        pool.params = params;
        return { close: pool.subscriptionClose };
      }

      close() {
        pool.close();
      }
    },
  };
});

vi.mock("./dm-relays", () => ({
  resolveDmRelays: async () => ["wss://relay.example"],
}));

import { subscribeInboxMessages } from "./private-messages";

describe("subscribeInboxMessages", () => {
  beforeEach(() => {
    pool.filter = undefined;
    pool.params = undefined;
    pool.close.mockClear();
    pool.subscriptionClose.mockClear();
  });

  it("does not filter by timestamp because NIP-59 wraps are backdated", async () => {
    const close = await subscribeInboxMessages(
      "a".repeat(64),
      async () => "",
      (payload) => payload,
      () => undefined,
    );

    expect(pool.filter).toEqual({
      kinds: [1059],
      "#p": ["a".repeat(64)],
    });
    expect(pool.filter).not.toHaveProperty("since");

    close();
    expect(pool.subscriptionClose).toHaveBeenCalledOnce();
    expect(pool.close).toHaveBeenCalledOnce();
  });
});
