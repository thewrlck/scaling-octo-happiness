import { describe, expect, it } from "vitest";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";
import {
  createDmRelayListEvent,
  mergeDmRelays,
  parseDmRelayList,
} from "./dm-relays";

describe("parseDmRelayList", () => {
  it("accepts a signed kind 10050 and normalizes at most three relays", () => {
    const key = generateSecretKey();
    const pubkey = getPublicKey(key);
    const event = finalizeEvent(
      {
        kind: 10050,
        created_at: 1_795_564_800,
        content: "",
        tags: [
          ["relay", "wss://relay.example.com/"],
          ["relay", "wss://relay.example.com"],
          ["relay", "ws://localhost:7777/path?ignored=true"],
          ["relay", "https://not-a-relay.example.com"],
          ["relay", "wss://third.example.com"],
          ["relay", "wss://fourth.example.com"],
        ],
      },
      key,
    );

    expect(parseDmRelayList(event, pubkey)).toEqual([
      "wss://relay.example.com",
      "ws://localhost:7777/path",
      "wss://third.example.com",
    ]);
  });

  it("rejects lists signed by another identity", () => {
    const key = generateSecretKey();
    const event = finalizeEvent(
      {
        kind: 10050,
        created_at: 1_795_564_800,
        content: "",
        tags: [["relay", "wss://relay.example.com"]],
      },
      key,
    );

    expect(parseDmRelayList(event, "a".repeat(64))).toEqual([]);
  });

  it("builds a small normalized inbox relay list", () => {
    expect(
      createDmRelayListEvent([
        "wss://one.example.com/",
        "wss://one.example.com",
        "invalid",
        "wss://two.example.com",
      ]).tags,
    ).toEqual([
      ["relay", "wss://one.example.com"],
      ["relay", "wss://two.example.com"],
    ]);
  });

  it("keeps configured fallbacks when an advertised inbox relay fails", () => {
    expect(
      mergeDmRelays(
        ["wss://recipient.example"],
        ["wss://relay.damus.io", "wss://recipient.example"],
      ),
    ).toEqual(["wss://recipient.example", "wss://relay.damus.io"]);
  });
});
