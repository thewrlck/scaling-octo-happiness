"use client";

import { useState } from "react";
import {
  Check,
  ExternalLink,
  Link2,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { verifyEvent } from "nostr-tools";
import { useSigner } from "@/nostr/signer-context";
import type { Locale } from "@/i18n/config";
import { protocolNamespace } from "@/config/protocol";
import { unixNow } from "@/lib/time";
import { siteConfig } from "@/config/site";
import { createDmRelayListEvent } from "@/nostr/dm-relays";
import { publishToRelays } from "@/nostr/publish";

function shortKey(pubkey: string) {
  return `${pubkey.slice(0, 8)}…${pubkey.slice(-8)}`;
}

export function ConnectPanel({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [bunker, setBunker] = useState("");
  const [notice, setNotice] = useState("");
  const [checking, setChecking] = useState(false);
  const [publishingRelays, setPublishingRelays] = useState(false);
  const [relayNotice, setRelayNotice] = useState<{
    type: "success" | "error";
    message: string;
  }>();
  const [relayInput, setRelayInput] = useState(
    siteConfig.dmFallbackRelays.join(", "),
  );
  const [diagnostic, setDiagnostic] = useState<
    "success" | "error" | undefined
  >();

  async function connectExtension() {
    setNotice("");
    try {
      await signer.connectNip07();
    } catch {
      setNotice(
        locale === "it"
          ? "Estensione NIP-07 non trovata. Installa o attiva nos2x e riprova."
          : "NIP-07 extension not found. Install or enable nos2x and try again.",
      );
    }
  }

  async function connectBunker() {
    setNotice("");
    try {
      await signer.connectNip46(bunker);
    } catch {
      setNotice(
        locale === "it"
          ? "Connessione bunker non riuscita. Controlla URI e relay."
          : "Could not connect to the bunker. Check the URI and relays.",
      );
    }
  }

  async function runDiagnostic() {
    if (!signer.session) return;
    setChecking(true);
    setDiagnostic(undefined);
    setNotice("");
    try {
      const challenge = crypto.randomUUID();
      const signed = await signer.signEvent({
        kind: 22242,
        created_at: unixNow(),
        content: "Sats Agency local signer diagnostic",
        tags: [
          ["t", "satsagency-smoke-test"],
          ["challenge", challenge],
        ],
      });
      if (!verifyEvent(signed)) throw new Error("INVALID_SIGNER_SIGNATURE");

      const plaintext = `${protocolNamespace}:${challenge}`;
      const ciphertext = await signer.encrypt(
        signer.session.pubkey,
        plaintext,
      );
      const decrypted = await signer.decrypt(
        signer.session.pubkey,
        ciphertext,
      );
      if (decrypted !== plaintext) throw new Error("NIP44_ROUNDTRIP_FAILED");
      setDiagnostic("success");
    } catch (cause) {
      setDiagnostic("error");
      const code = cause instanceof Error ? cause.message : "";
      setNotice(
        code === "SIGNER_IDENTITY_CHANGED_RETRY"
          ? locale === "it"
            ? "L’account attivo nel signer è cambiato. Identità aggiornata: ripeti l’azione."
            : "The active signer account changed. Identity updated: try the action again."
          : cause instanceof Error
            ? cause.message
          : locale === "it"
            ? "Diagnostica signer non riuscita."
            : "Signer diagnostic failed.",
      );
    } finally {
      setChecking(false);
    }
  }

  async function publishInboxRelays() {
    setPublishingRelays(true);
    setRelayNotice(undefined);
    try {
      const event = await signer.signEvent(
        createDmRelayListEvent(relayInput.split(",")),
      );
      const destinations = [
        ...new Set([
          ...siteConfig.publicRelays,
          ...siteConfig.dmFallbackRelays,
        ]),
      ];
      const result = await publishToRelays(event, destinations);
      setRelayNotice({
        type: "success",
        message:
          locale === "it"
            ? `Lista inbox pubblicata su ${result.accepted} relay.`
            : `Inbox relay list published to ${result.accepted} relays.`,
      });
    } catch (cause) {
      setRelayNotice({
        type: "error",
        message:
          cause instanceof Error ? cause.message : "Relay list publish failed",
      });
    } finally {
      setPublishingRelays(false);
    }
  }

  if (signer.session) {
    return (
      <section className="connection-success">
        <span className="success-icon">
          <Check size={24} />
        </span>
        <p className="eyebrow">NOSTR CONNECTED</p>
        <h2>{locale === "it" ? "Identità collegata" : "Identity connected"}</h2>
        <code>{shortKey(signer.session.pubkey)}</code>
        <p>
          {locale === "it" ? "Signer utilizzato" : "Signer in use"}:{" "}
          <strong>{signer.session.type.toUpperCase()}</strong>
        </p>
        {signer.session.type === "nip55" ? (
          <p className="form-notice" role="status">
            {locale === "it"
              ? "Identità Android acquisita. In questa versione web firma e cifratura NIP-55 richiedono ancora callback persistenti: usa NIP-46 o NIP-07 per pubblicare e gestire messaggi."
              : "Android identity acquired. In this web version, NIP-55 signing and encryption still require persistent callbacks: use NIP-46 or NIP-07 to publish and manage messages."}
          </p>
        ) : (
          <div className="signer-diagnostic">
            <ShieldCheck size={20} />
            <div>
              <strong>
                {locale === "it"
                  ? "Verifica firma e cifratura"
                  : "Verify signing and encryption"}
              </strong>
              <small>
                {locale === "it"
                  ? "Firma un evento temporaneo e prova NIP-44 localmente. Non pubblica nulla."
                  : "Signs a temporary event and tests NIP-44 locally. Nothing is published."}
              </small>
            </div>
            <button
              className="button button-primary"
              type="button"
              disabled={checking}
              onClick={runDiagnostic}
            >
              {checking
                ? locale === "it"
                  ? "Verifica…"
                  : "Checking…"
                : locale === "it"
                  ? "Esegui verifica"
                  : "Run check"}
            </button>
          </div>
        )}
        {diagnostic === "success" && (
          <p className="form-notice form-notice-success" role="status">
            {locale === "it"
              ? "Firma valida e round trip NIP-44 completato. Nessun evento pubblicato."
              : "Valid signature and NIP-44 round trip completed. No event was published."}
          </p>
        )}
        {diagnostic === "error" && notice && (
          <p className="form-notice form-notice-error" role="alert">
            {notice}
          </p>
        )}
        {signer.session.type !== "nip55" && (
          <div className="inbox-relay-settings">
          <div>
            <strong>NIP-17 inbox relays</strong>
            <small>
              {locale === "it"
                ? "Pubblica dove vuoi ricevere messaggi privati. La lista è pubblica, i messaggi restano cifrati."
                : "Publish where you want to receive private messages. The list is public; messages remain encrypted."}
            </small>
          </div>
          <label className="field">
            <span>
              {locale === "it"
                ? "Relay, separati da virgola"
                : "Comma-separated relays"}
            </span>
            <input
              value={relayInput}
              onChange={(event) => setRelayInput(event.target.value)}
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            disabled={publishingRelays}
            onClick={publishInboxRelays}
          >
            {publishingRelays
              ? locale === "it"
                ? "Pubblicazione…"
                : "Publishing…"
              : locale === "it"
                ? "Pubblica lista inbox"
                : "Publish inbox list"}
          </button>
          {relayNotice && (
            <p
              className={`form-notice ${
                relayNotice.type === "success"
                  ? "form-notice-success"
                  : "form-notice-error"
              }`}
              role={relayNotice.type === "success" ? "status" : "alert"}
            >
              {relayNotice.message}
            </p>
          )}
          </div>
        )}
        <button
          className="button button-secondary"
          type="button"
          onClick={signer.logout}
        >
          <LogOut size={16} />
          {locale === "it" ? "Disconnetti" : "Disconnect"}
        </button>
      </section>
    );
  }

  return (
    <div className="connect-grid">
      <article className="connect-card connect-featured">
        <div className="connect-icon">
          <Link2 />
        </div>
        <span className="recommended">
          {locale === "it" ? "Consigliato" : "Recommended"}
        </span>
        <h2>Remote signer</h2>
        <p>
          {locale === "it"
            ? "Incolla il bunker URI generato dal tuo signer. La chiave privata non entra mai nel sito."
            : "Paste the bunker URI generated by your signer. Your private key never enters this website."}
        </p>
        <label className="field">
          <span>Bunker URI</span>
          <input
            value={bunker}
            onChange={(event) => setBunker(event.target.value)}
            placeholder="bunker://…"
          />
        </label>
        <button
          className="button button-primary"
          type="button"
          disabled={!bunker || signer.connecting}
          onClick={connectBunker}
        >
          {signer.connecting
            ? locale === "it"
              ? "Connessione…"
              : "Connecting…"
            : locale === "it"
              ? "Collega NIP-46"
              : "Connect NIP-46"}
        </button>
      </article>

      <article className="connect-card">
        <div className="connect-icon">
          <ExternalLink />
        </div>
        <h2>Browser extension</h2>
        <p>
          {locale === "it"
            ? "Usa nos2x o un'altra estensione compatibile con NIP-07."
            : "Use nos2x or another NIP-07 compatible extension."}
        </p>
        <button
          className="button button-secondary"
          type="button"
          onClick={connectExtension}
        >
          {locale === "it" ? "Usa l’estensione" : "Use extension"}
        </button>
      </article>

      <article className="connect-card">
        <div className="connect-icon">
          <Smartphone />
        </div>
        <h2>Android signer</h2>
        <p>
          {locale === "it"
            ? "Acquisisci la tua identità da Amber o un signer Android. Per firmare e cifrare nell’MVP usa NIP-46 o NIP-07."
            : "Get your identity from Amber or another Android signer. Use NIP-46 or NIP-07 to sign and encrypt in the MVP."}
        </p>
        <button
          className="button button-secondary"
          type="button"
          onClick={signer.connectNip55}
        >
          {locale === "it" ? "Apri il signer" : "Open signer"}
        </button>
      </article>

      {notice && (
        <p className="form-notice form-notice-error" role="alert">
          {notice}
        </p>
      )}
    </div>
  );
}
