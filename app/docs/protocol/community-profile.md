# Sats Agency community profile

Status: experimental v1.

## Event

- Kind: `38389`
- Semantics: addressable event
- Required `d` tag: `profile`
- Author: the community identity
- Content: UTF-8 JSON

The kind is experimental until it is registered in the Nostr event kind
registry. Clients must validate the signature and schema before displaying it.

## Required tags

```json
[
  ["d", "profile"],
  ["name", "Bitcoin Community"],
  ["t", "education"],
  ["l", "it"],
  ["location", "IT"]
]
```

Tags support relay-side discovery. The full profile remains in `content`.

## Content

```json
{
  "schema": "satsagency.community",
  "version": 1,
  "name": "Bitcoin Community",
  "slug": "bitcoin-community",
  "summary": "Short public description",
  "description": "Long public description",
  "languages": ["it", "en"],
  "location": { "city": "Milano", "country": "IT" },
  "categories": ["Education", "Meetup"],
  "channels": [
    {
      "id": "meetup",
      "type": "meetup",
      "mode": "offline",
      "name": "Monthly meetup",
      "reach": 120,
      "unit": "participants",
      "updatedAt": 1795564800,
      "proofUrl": "https://example.com/evidence"
    }
  ]
}
```

Reach is deliberately represented per channel. Clients must not sum unrelated
audiences automatically.

## Verification

Sats Agency publishes a NIP-32 `kind:1985` label:

```json
[
  ["L", "satsagency.community"],
  ["l", "verified", "satsagency.community"],
  ["e", "<exact-profile-event-id>"],
  ["p", "<community-pubkey>"]
]
```

Verification applies to that exact event, not every future profile version.

Sats Agency may publish a newer label with `suspended` in place of `verified`.
For each exact profile event, clients use the newest valid Agency label. A
profile update therefore returns to an unverified state until Agency attests
that new event.

Valid unverified profiles remain publicly accessible and receive `noindex`
metadata. Only exact verified versions appear in discovery results and the XML
sitemap.

All profile, media, channel and proof links are restricted to HTTP(S). Public
media is loaded directly from the declared host with a `no-referrer` policy;
the application does not proxy or persist those files.
