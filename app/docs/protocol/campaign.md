# Sats Agency private campaign

Status: experimental v1.

Campaigns are structured payloads transported through NIP-17-compatible direct
messages:

1. a `kind:14` unsigned rumor contains the JSON payload;
2. the sender encrypts and signs a NIP-59 `kind:13` seal;
3. an ephemeral key produces the `kind:1059` gift wrap;
4. the wrap is sent to the recipient's NIP-10050 relays or configured fallback.

The message subject is `satsagency:campaign:v1`.

The initial recipient is always the official Sats Agency pubkey. Community
proposals are separate encrypted conversations created by Sats Agency.

## Proposal lifecycle

1. Sponsor sends `satsagency:campaign:v1` to Agency.
2. Agency sends `satsagency:proposal:v1` separately to each community.
3. Community sends `satsagency:proposal-response:v1` to Agency.
4. Every recipient reconstructs state from the immutable signed message log.

Sponsor identity is withheld from the community unless Agency explicitly sets
`sponsor.disclosed` in the proposal payload.

Before responding, Agency and community may exchange
`satsagency:proposal-message:v1` gift wraps. Each payload references the
campaign and community pubkeys, allowing clients to reconstruct an isolated
negotiation thread without exposing it publicly.

## Campaign state and conversation

Agency sends status transitions to the sponsor with
`satsagency:campaign-update:v1`. The payload references the immutable campaign
ID and may contain per-community statuses and a human-readable note.

Sponsor and Agency exchange text messages with
`satsagency:campaign-message:v1`. Each message is an independent NIP-59 gift
wrap and includes the campaign ID. Clients order decrypted messages by the
rumor timestamp and derive the current status from the newest valid update.

Local storage is only a cache of campaigns created on the current device. The
signed and encrypted Nostr event log remains authoritative.

## Security properties

- sponsor details are absent from public tags;
- the gift wrap only exposes the intended recipient;
- the outer event uses a fresh ephemeral key;
- campaign revisions create new events and never rewrite history;
- no `nsec` is handled by the web application.
- every decrypted payload is validated against a strict versioned Zod schema;
- unknown fields, invalid pubkeys, oversized text and invalid state values are
  discarded;
- clients bind each payload schema to its expected message subject and sender;
- sponsor and community inboxes only accept messages signed by the official
  Agency pubkey.
- direct-message gift wraps require exactly one recipient, bound identically in
  the outer wrap and inner rumor; duplicate subjects and tagged seals are
  rejected.

## Inbox relay discovery

Before publishing a gift wrap, clients resolve the recipient's signed
`kind:10050` NIP-17 inbox relay list. Relay URLs are normalized, deduplicated
and limited to three. The configured inbox relay is used only when discovery
is unavailable. Connected users can publish their own signed inbox relay list
from the connection screen.

## Campaign targets

Each selected community carries the exact signed public profile data captured
from the board. Sponsors explicitly choose one or more channel IDs for every
community; clients reject submission when a target has no channel. Optional
custom allocations must still total 100%.
