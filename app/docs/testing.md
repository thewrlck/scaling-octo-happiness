# Testing

## Automated checks

Run the complete release pipeline with:

```bash
pnpm check
```

It covers linting, TypeScript, protocol unit tests, the static export and all
Playwright scenarios on desktop and mobile Chromium.

## Real signer smoke test

Last completed: 26 November 2026.

- Signer: nos2x through NIP-07
- Public-key connection: passed
- Temporary event signature and local verification: passed
- NIP-44 encryption to the connected identity: passed
- NIP-44 decryption and plaintext round trip: passed
- Events published to relays: none
- Private keys handled by the application: none
- Build under test: static production export served locally

The diagnostic is available on the connection page after signing in. It signs
an ephemeral event and performs a self-encryption round trip without publishing
the event or retaining the plaintext.

NIP-55 currently has automated desktop/mobile coverage for the Android identity
callback and URL restoration. The static web MVP does not claim signing or
NIP-44 support through NIP-55 until persistent operation callbacks are
implemented and tested on a real Android signer.
