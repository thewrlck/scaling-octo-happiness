# Public beta

The beta uses public Nostr relays and a public Blossom server, while remaining
logically separate from production.

## Isolation

Beta builds use:

- payload schemas under `satsagency-beta.*`;
- the replaceable profile coordinate `d = satsagency-beta:profile`;
- the NIP-32 label namespace `satsagency-beta.community`;
- NIP-17 subjects prefixed with `satsagency-beta:`;
- local browser cache keys prefixed with `satsagency-beta`;
- an independently configurable Agency npub;
- `noindex, nofollow` metadata and a `Disallow: /` robots policy;
- no production Plausible analytics.

Production continues to read and publish only `satsagency.*` events with
`d = profile`. It therefore ignores beta profiles, labels, campaigns, proposals
and chat messages even when both environments use the same public relays.

Blossom objects are content-addressed public files. A beta upload may exist on
the same Blossom server, but production cannot discover it unless a production
event explicitly references its URL. The application does not delete remote
Blossom objects.

## Configure

Copy the example configuration:

```bash
cp beta.env.example beta.env
```

Set:

- `NEXT_PUBLIC_SITE_URL` to the beta HTTPS origin;
- `NEXT_PUBLIC_AGENCY_NPUB` to the Agency npub used by the beta;
- the desired public relay and Blossom endpoints.

Never place an `nsec`, raw private key or signer secret in this file. Every
`NEXT_PUBLIC_*` value is embedded in the browser bundle.

Load the environment before validation and build:

```bash
set -a
source beta.env
set +a
node scripts/validate-agency-npub.mjs
pnpm build
```

The build fails if beta tries to use the production namespace, production site
origin, or omits its Agency npub. Reusing the production npub is supported
because protocol namespaces isolate the data, but validation prints a warning:
both environments then share the same signing authority and security boundary.

## Branches and GitHub Pages

The repository has two source branches:

- `main`: production source, exported at
  `https://OWNER.github.io/REPOSITORY/`;
- `beta`: beta source, exported with `basePath=/REPOSITORY/beta` at
  `https://OWNER.github.io/REPOSITORY/beta/`.

GitHub Pages accepts only one deployed artifact per repository. The combined
workflow therefore checks out both branches, builds them independently, copies
the beta export under the production export's `out/beta/` directory, and
deploys the resulting single artifact.

Create the beta branch after these changes reach `main`:

```bash
git switch main
git switch -c beta
git push -u origin beta
```

Add these GitHub Actions variables to the single repository:

- `SATSAGENCY_BETA_AGENCY_NPUB`: the beta npub; it may equal production;
- `SATSAGENCY_AGENCY_NPUB`: the production npub;
- optionally `SATSAGENCY_BETA_NOSTR_RELAYS`;
- optionally `SATSAGENCY_BETA_DM_RELAYS`;
- optionally `SATSAGENCY_BETA_BLOSSOM_URL`.

No additional repository, deploy token, custom domain or DNS record is needed.
Pushes to either `main` or `beta` rebuild the beta and deploy the combined
Pages artifact. Production is included only when its release gate is enabled.

## Production release gate

Production is disabled by default. If the repository variable
`SATSAGENCY_PRODUCTION_ENABLED` is missing or differs from the exact lowercase
string `true`, the workflow publishes only a noindex “Coming soon” page at the
site root while keeping `/beta/` available.

To release production:

1. Open **Settings → Secrets and variables → Actions → Variables**.
2. Create `SATSAGENCY_PRODUCTION_ENABLED` with value `true`.
3. Run the Pages workflow manually or push to `main`.

Setting it back to `false` and running the workflow replaces production with
the holding page again.
