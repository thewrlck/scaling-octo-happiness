# Sats Agency app

Static, database-free marketplace connecting Bitcoin-only communities and
sponsors through Nostr.

## Commands

```bash
pnpm install
pnpm dev
pnpm check
```

`pnpm check` runs lint, TypeScript, unit tests and all Playwright E2E scenarios,
then leaves a fresh static production export in `out/`.

## Architecture

- Next.js static export hosted on GitHub Pages
- full NIP-46/NIP-07 signing and NIP-55 Android identity callback
- public profiles stored as signed Nostr events
- rich public profiles with external media, website and public contact
- NIP-32 Agency verification labels
- NIP-44/NIP-59 private campaign delivery
- Blossom BUD-02 uploads authorized with signed BUD-11 events
- Agency review queue and NIP-32 verification attestations
- encrypted Agency-to-community proposals and signed responses
- immutable campaign status updates and private sponsor negotiation threads
- per-community channel selection, removable targets and validated local drafts
- strict runtime validation and sender/subject binding for relay messages
- NIP-17 kind `10050` inbox relay discovery and signed relay preferences
- public `noindex` profiles with verified-only discovery and sitemap entries
- relay-resilient hourly snapshots that preserve cached immutable profiles
- local browser storage only for sessions, drafts, preferences and cache
- in-app deletion of all `satsagency-*` browser data

Pushes and pull requests run the complete test suite. Scheduled Pages rebuilds
reuse the previous validated Nostr snapshot, refresh relay data and produce a
new production export without reinstalling the browser test runtime.

No private key, database or application server is used.

The static web MVP does not yet resume multi-step NIP-55 signing/encryption
callbacks after Android switches back to the browser. NIP-55 can establish the
identity; publishing and private messaging currently require NIP-46 or NIP-07.

## Configuration

Public endpoint defaults live in `src/config/site.ts`. There is no default
Agency identity: every environment must provide `NEXT_PUBLIC_AGENCY_NPUB` at
build time.

Protocol drafts are documented in `docs/protocol/`.
Release readiness is tracked in `docs/release-checklist.md`.
An isolated relay and Blossom environment is documented in `docs/sandbox.md`.
The isolated public beta served from `/beta/` and its `beta` source branch are
documented in `docs/beta.md`.

Production deployment accepts only the public Agency identity through the
`SATSAGENCY_AGENCY_NPUB` GitHub Actions repository variable. The workflow
validates it and derives the hexadecimal pubkey internally; no secret key is
stored by the application or CI.

## E2E tests

Playwright runs every user-facing flow on desktop Chromium and a mobile
Chromium viewport. Signer and relay interactions are deterministic mocks.

Real NIP-07 smoke tests are performed manually with nos2x before release.
The procedure and latest result are recorded in `docs/testing.md`.
