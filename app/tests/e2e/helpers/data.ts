import type { Page } from "@playwright/test";
import { siteConfig } from "../../../src/config/site";
import { demoCommunities } from "../../../src/fixtures/communities";
import type { PrivateMessage } from "../../../src/nostr/private-messages";
import type {
  CampaignMessagePayload,
  CampaignPayload,
  CampaignUpdatePayload,
  ProposalMessagePayload,
  ProposalPayload,
  ProposalResponsePayload,
} from "../../../src/schemas/campaign";

export { demoCommunities };

const sponsorPubkey =
  "e493dbf1c10d80f3581e4904930b1404cc6c13900ee0758474fa94abe8c4cd13";

const campaign: PrivateMessage<CampaignPayload> = {
  wrapId: "d".repeat(64),
  sender: sponsorPubkey,
  recipient: siteConfig.agencyPubkey,
  subject: "satsagency:campaign:v1",
  createdAt: 1_795_564_800,
  payload: {
    schema: "satsagency.campaign",
    version: 1,
    id: "campaign-demo",
    createdAt: 1_795_564_800,
    sponsor: { company: "Acme Bitcoin", contact: "sponsor@example.com" },
    title: "Lightning launch",
    objective: "Meetup activation and editorial content for a product launch.",
    budget: { sats: 5_000_000, fiatAmount: 3_000, fiatCurrency: "EUR" },
    communities: [
      {
        pubkey: demoCommunities[0].pubkey,
        name: demoCommunities[0].name,
        allocation: 60,
        channels: ["meetup", "nostr"],
        status: "pending",
      },
      {
        pubkey: demoCommunities[1].pubkey,
        name: demoCommunities[1].name,
        allocation: 40,
        channels: ["newsletter"],
        status: "pending",
      },
    ],
    allocationMode: "custom",
    status: "submitted",
  },
};

const sponsorMessage: PrivateMessage<CampaignMessagePayload> = {
  wrapId: "7".repeat(64),
  sender: sponsorPubkey,
  recipient: siteConfig.agencyPubkey,
  subject: "satsagency:campaign-message:v1",
  createdAt: 1_795_564_920,
  payload: {
    schema: "satsagency.campaign-message",
    version: 1,
    campaignId: "campaign-demo",
    text: "Possiamo anticipare il primo meetup?",
    sentAt: 1_795_564_920,
  },
};

const proposalResponse: PrivateMessage<ProposalResponsePayload> = {
  wrapId: "6".repeat(64),
  sender: demoCommunities[0].pubkey,
  recipient: siteConfig.agencyPubkey,
  subject: "satsagency:proposal-response:v1",
  createdAt: 1_795_564_910,
  payload: {
    schema: "satsagency.proposal-response",
    version: 1,
    campaignId: "campaign-demo",
    proposalWrapId: "9".repeat(64),
    status: "accepted",
  },
};

const communityMessage: PrivateMessage<ProposalMessagePayload> = {
  wrapId: "4".repeat(64),
  sender: demoCommunities[0].pubkey,
  recipient: siteConfig.agencyPubkey,
  subject: "satsagency:proposal-message:v1",
  createdAt: 1_795_564_930,
  payload: {
    schema: "satsagency.proposal-message",
    version: 1,
    campaignId: "campaign-demo",
    communityPubkey: demoCommunities[0].pubkey,
    text: "Possiamo confermare la venue entro venerdì.",
    sentAt: 1_795_564_930,
  },
};

const proposal: PrivateMessage<ProposalPayload> = {
  wrapId: "9".repeat(64),
  sender: siteConfig.agencyPubkey,
  recipient: demoCommunities[0].pubkey,
  subject: "satsagency:proposal:v1",
  createdAt: 1_795_564_800,
  payload: {
    schema: "satsagency.proposal",
    version: 1,
    campaignId: "campaign-demo",
    title: "Lightning launch",
    objective: "Two meetup activations and one Nostr editorial series.",
    budget: { sats: 3_000_000, fiatAmount: 1_800, fiatCurrency: "EUR" },
    community: {
      pubkey: demoCommunities[0].pubkey,
      name: demoCommunities[0].name,
      allocation: 60,
      channels: ["meetup", "nostr"],
    },
    sponsor: { disclosed: false },
    status: "contacted",
  },
};

const agencyMessage: PrivateMessage<ProposalMessagePayload> = {
  wrapId: "5".repeat(64),
  sender: siteConfig.agencyPubkey,
  recipient: demoCommunities[0].pubkey,
  subject: "satsagency:proposal-message:v1",
  createdAt: 1_795_564_850,
  payload: {
    schema: "satsagency.proposal-message",
    version: 1,
    campaignId: "campaign-demo",
    communityPubkey: demoCommunities[0].pubkey,
    text: "Il primo meetup può essere anticipato di una settimana?",
    sentAt: 1_795_564_850,
  },
};

const update: PrivateMessage<CampaignUpdatePayload> = {
  wrapId: "8".repeat(64),
  sender: siteConfig.agencyPubkey,
  recipient: sponsorPubkey,
  subject: "satsagency:campaign-update:v1",
  createdAt: 1_795_564_900,
  payload: {
    schema: "satsagency.campaign-update",
    version: 1,
    campaignId: "campaign-demo",
    status: "under_review",
    note: "Sats Agency ha iniziato la revisione del brief.",
  },
};

export async function seedE2EData(page: Page) {
  await page.addInitScript(
    ({ profiles, agency, community, sponsor }) => {
      window.localStorage.setItem(
        "satsagency-e2e-profiles",
        JSON.stringify(profiles),
      );
      window.localStorage.setItem(
        "satsagency-e2e-agency",
        JSON.stringify(agency),
      );
      window.localStorage.setItem(
        "satsagency-e2e-community",
        JSON.stringify(community),
      );
      window.localStorage.setItem(
        "satsagency-e2e-sponsor",
        JSON.stringify(sponsor),
      );
    },
    {
      profiles: demoCommunities.map((profile, index) => ({
        ...profile,
        eventId: String(index + 1).repeat(64),
        createdAt: 1_795_564_800 + index,
      })),
      agency: {
        candidates: demoCommunities.slice(0, 2).map((profile, index) => ({
          ...profile,
          verified: false,
          eventId: String(index + 4).repeat(64),
          createdAt: 1_795_564_800,
        })),
        campaigns: [campaign],
        messages: [sponsorMessage],
        responses: [proposalResponse],
        proposalMessages: [communityMessage],
        verificationStates: {
          ["5".repeat(64)]: "verified",
        },
      },
      community: {
        proposals: [proposal],
        messages: [agencyMessage],
      },
      sponsor: { inbox: [update] },
    },
  );
}
