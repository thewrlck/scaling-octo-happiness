# Release checklist

## Core MVP functionality

- [x] Italian and English static routes
- [x] responsive light/dark interface
- [x] NIP-07 signing and NIP-44 encryption
- [x] NIP-46 remote signer sessions
- [x] NIP-55 Android identity callback
- [x] signed community profile editor and Blossom media uploads
- [x] public verified and unverified profile pages
- [x] exact-event NIP-32 verification and suspension
- [x] verified-only community discovery
- [x] multi-community campaign builder with channel selection
- [x] validated local campaign drafts and history
- [x] encrypted sponsor-to-Agency campaign submission
- [x] encrypted Agency-to-community proposals
- [x] community responses and negotiation messages
- [x] sponsor status updates and Agency conversation
- [x] NIP-17 inbox relay discovery and publication
- [x] local-data deletion controls
- [x] verified-only sitemap and dashboard `noindex`
- [x] static GitHub Pages workflow with hourly Nostr refresh

## Automated release gate

- [x] ESLint
- [x] strict TypeScript
- [x] protocol and storage unit tests
- [x] desktop Chromium E2E
- [x] mobile Chromium E2E
- [x] production static export after E2E
- [x] automated validation of the final Pages artifact
- [x] production/E2E fixture isolation
- [x] production dependency audit with no known vulnerabilities
- [x] isolated local relay and Blossom sandbox

## Manual checks before public launch

- [x] real nos2x connection, signature and NIP-44 round trip
- [ ] publish and verify one real community profile
- [ ] complete one real sponsor → Agency → community encrypted flow
- [ ] smoke-test a real NIP-46 bunker
- [ ] validate media upload against the selected production Blossom server
- [ ] review privacy/legal copy for commercial launch
- [ ] verify DNS, GitHub Pages environment and custom domain certificate
- [ ] set the `SATSAGENCY_AGENCY_NPUB` GitHub Actions repository variable
- [ ] test Safari desktop and at least one physical Android browser

## Known MVP boundary

NIP-55 establishes and restores the Android identity. The static web client does
not yet resume signing and NIP-44 operations across Android callback navigation;
those actions currently require NIP-46 or NIP-07.

Payments are intentionally outside the MVP. Agreements and negotiation happen
in the application, while settlement remains external.
