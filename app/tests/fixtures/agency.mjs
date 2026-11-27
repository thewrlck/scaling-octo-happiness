import { nip19 } from "nostr-tools";

export const testAgencyPubkey =
  "7bf11759234327193da2da99a6ef1c3bab99f9aa8a044057ff9ec554e60478bc";
export const testAgencyNpub = nip19.npubEncode(testAgencyPubkey);
