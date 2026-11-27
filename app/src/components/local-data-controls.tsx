"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/i18n/config";

export function LocalDataControls({ locale }: { locale: Locale }) {
  const [confirming, setConfirming] = useState(false);

  function clearLocalData() {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("satsagency-")) {
        window.localStorage.removeItem(key);
      }
    }
    window.location.reload();
  }

  return (
    <div className="local-data-controls">
      <h2>
        {locale === "it" ? "Controllo dei dati locali" : "Local data control"}
      </h2>
      <p>
        {locale === "it"
          ? "Puoi eliminare sessione, preferenze, cache e bozze salvate da Sats Agency in questo browser. Gli eventi già pubblicati su Nostr non vengono rimossi."
          : "You can delete the session, preferences, cache and drafts saved by Sats Agency in this browser. Events already published to Nostr are not removed."}
      </p>
      {confirming ? (
        <div className="local-data-confirm">
          <p role="alert">
            {locale === "it"
              ? "L’operazione disconnetterà il signer e ricaricherà la pagina."
              : "This will disconnect the signer and reload the page."}
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={clearLocalData}
          >
            <Trash2 size={16} />
            {locale === "it"
              ? "Conferma cancellazione"
              : "Confirm deletion"}
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setConfirming(false)}
          >
            {locale === "it" ? "Annulla" : "Cancel"}
          </button>
        </div>
      ) : (
        <button
          className="button button-secondary"
          type="button"
          onClick={() => setConfirming(true)}
        >
          <Trash2 size={16} />
          {locale === "it" ? "Cancella dati locali" : "Delete local data"}
        </button>
      )}
    </div>
  );
}
