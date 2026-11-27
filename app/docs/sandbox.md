# Local sandbox

The sandbox runs the application against infrastructure that is isolated from
public Nostr relays and production Blossom servers.

| Service | Local URL | Persistent volume |
| --- | --- | --- |
| Sats Agency | `http://127.0.0.1:3000/it/` | local browser storage |
| Nostr relay | `ws://127.0.0.1:7000` | `relay_data` |
| Blossom | `http://127.0.0.1:3002` | `blossom_data` |

Every published profile, label, inbox list and encrypted gift wrap stays in the
local relay. Uploaded media stays in the local Blossom volume. All ports bind
to loopback and are not exposed on the LAN.

## Start with the default Agency identity

```bash
pnpm sandbox:up
```

This is useful for sponsor and community testing. The default Agency npub is
the production public identity, so Agency actions still require its real signer.

## Use a disposable Agency identity

Create or select a disposable account in nos2x. Keep its secret in the extension:
the application and Docker only need its public `npub`.

Generate the sandbox environment file:

```bash
pnpm sandbox:identity -- npub1... > sandbox.env
pnpm sandbox:up:configured
```

`sandbox.env` is ignored by Git. It contains public identity values only; never
put an `nsec` or a raw secret key in it.

The orange **LOCAL SANDBOX** banner confirms that the app was compiled with
isolated endpoints. If the Agency npub changes, restart the app because
`NEXT_PUBLIC_*` values are compiled into the browser bundle:

```bash
docker compose -f compose.sandbox.yml restart app
```

Once the stack is ready, verify a real relay publish/read and authenticated
Blossom upload/download using a transient in-memory test key:

```bash
pnpm sandbox:smoke
```

## Test the complete workflow

Use three separate browser profiles (recommended) or three isolated browser
contexts so local caches cannot cross roles:

1. **Community**: connect a disposable signer, publish the inbox relay list
   (`ws://127.0.0.1:7000`), upload media and publish a profile.
2. **Agency**: connect the disposable signer configured in `sandbox.env`, verify
   the profile and forward proposals.
3. **Sponsor**: connect a third signer, select the verified community and submit
   a campaign.
4. Return to Agency, then Community, then Sponsor to complete the encrypted
   negotiation and status flow.

After a profile is verified, the runtime board discovers it directly from the
local relay. The development server also resolves its public profile route.

## Inspect and stop

```bash
pnpm sandbox:logs
pnpm sandbox:down
```

`sandbox:down` stops containers but preserves relay events and uploaded media.

## Completely reset the sandbox

First use **Privacy → Delete local data** in every browser profile used for the
test. Then remove all Docker volumes:

```bash
pnpm sandbox:reset
```

The next `sandbox:up` starts with an empty relay, an empty Blossom store and new
application dependency/cache volumes. Public relays and production Blossom are
never contacted while the sandbox banner is present.

## Notes

- HTTP and `ws://` are intentional for loopback-only development.
- Image and file uploads are capped at 50 MiB and expire after at most seven
  days unless the sandbox is reset sooner.
- The official relay image is pinned to an exact digest. Blossom is built from
  an exact upstream Git commit. Docker Desktop emulates the relay's amd64 image
  on Apple Silicon.
- The first startup builds both services and can take several minutes.
