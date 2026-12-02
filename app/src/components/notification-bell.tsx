"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellRing, Check, MessageCircle, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSigner } from "@/nostr/signer-context";
import { siteConfig } from "@/config/site";
import {
  useChat,
  workflowActivityId,
  workflowActivityPeer,
} from "./chat-context";

export function NotificationBell({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const chat = useChat();
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >(
    typeof Notification === "undefined"
      ? "unsupported"
      : Notification.permission,
  );
  if (!signer.session || signer.session.type === "nip55") return null;

  return (
    <>
      <button
        className="icon-button notification-button"
        type="button"
        aria-label={locale === "it" ? "Notifiche" : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Bell size={18} />
        {chat.unreadCount > 0 && (
          <span className="notification-count">
            {Math.min(chat.unreadCount, 99)}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            className="notification-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.currentTarget === event.target) setOpen(false);
            }}
          >
            <section
              className="notification-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-title"
            >
              <header>
                <div>
                  <span className="notification-modal-icon">
                    <BellRing size={20} />
                  </span>
                  <div>
                    <h2 id="notification-title">
                      {locale === "it" ? "Notifiche" : "Notifications"}
                    </h2>
                    <p>
                      {chat.unreadCount > 0
                        ? locale === "it"
                          ? `${chat.unreadCount} messaggi da leggere`
                          : `${chat.unreadCount} messages to read`
                        : locale === "it"
                          ? "Sei al corrente di tutto"
                          : "You're all caught up"}
                    </p>
                  </div>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={
                    locale === "it" ? "Chiudi notifiche" : "Close notifications"
                  }
                  onClick={() => setOpen(false)}
                >
                  <X size={18} />
                </button>
              </header>

              <div className="notification-modal-list">
              {chat.messages
                .filter(
                  (message) =>
                    message.sender !== signer.session?.pubkey &&
                    !chat.readIds.has(message.payload.id),
                )
                .map((message) => {
                  const sender =
                    message.sender === siteConfig.agencyPubkey
                      ? "Sats Agency"
                      : `${message.sender.slice(0, 12)}…`;
                  return (
                    <button
                      type="button"
                      key={message.payload.id}
                      onClick={() => {
                        chat.openChat(message.sender);
                        setOpen(false);
                      }}
                    >
                      <span className="notification-item-icon">
                        <MessageCircle size={18} />
                      </span>
                      <span>
                        <strong>{sender}</strong>
                        <small>
                          {locale === "it"
                            ? "Nuovo messaggio privato"
                            : "New private message"}
                        </small>
                      </span>
                      <time>
                        {new Intl.DateTimeFormat(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(new Date(message.payload.sentAt * 1000))}
                      </time>
                    </button>
                  );
                })}
              {chat.activities
                .filter(
                  (activity) =>
                    activity.sender !== signer.session?.pubkey &&
                    !chat.readIds.has(workflowActivityId(activity)),
                )
                .map((activity) => {
                  const peer = workflowActivityPeer(
                    activity,
                    signer.session!.pubkey,
                  );
                  const sender =
                    activity.sender === siteConfig.agencyPubkey
                      ? "Sats Agency"
                      : `${activity.sender.slice(0, 12)}…`;
                  return (
                    <button
                      type="button"
                      key={workflowActivityId(activity)}
                      onClick={() => {
                        if (peer) chat.openChat(peer);
                        setOpen(false);
                      }}
                    >
                      <span className="notification-item-icon">
                        <MessageCircle size={18} />
                      </span>
                      <span>
                        <strong>{sender}</strong>
                        <small>
                          {locale === "it"
                            ? "Nuovo aggiornamento privato"
                            : "New private update"}
                        </small>
                      </span>
                      <time>
                        {new Intl.DateTimeFormat(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(
                          new Date(
                            (activity.payload.chat?.createdAt ??
                              activity.createdAt) * 1000,
                          ),
                        )}
                      </time>
                    </button>
                  );
                })}
              {chat.unreadCount === 0 && (
                <div className="notification-modal-empty">
                  <span>
                    <Check size={22} />
                  </span>
                  <strong>
                    {locale === "it"
                      ? "Nessuna nuova notifica"
                      : "No new notifications"}
                  </strong>
                  <p>
                    {locale === "it"
                      ? "I nuovi messaggi compariranno qui."
                      : "New messages will appear here."}
                  </p>
                </div>
              )}
              </div>

              <footer>
              <div>
                <strong>
                  {locale === "it"
                    ? "Notifiche di sistema"
                    : "System notifications"}
                </strong>
                <small>
                  {permission === "granted"
                    ? locale === "it"
                      ? "Attive, senza anteprima del testo"
                      : "Enabled, without message preview"
                    : locale === "it"
                      ? "Ricevi avvisi mentre il sito è aperto"
                      : "Receive alerts while the site is open"}
                </small>
              </div>
              <button
                className="button button-secondary"
                type="button"
                disabled={permission === "granted" || permission === "unsupported"}
                onClick={() =>
                  void chat.requestNotifications().then(setPermission)
                }
              >
                {permission === "granted"
                  ? locale === "it"
                    ? "Attive"
                    : "Enabled"
                  : locale === "it"
                    ? "Attiva"
                    : "Enable"}
              </button>
              </footer>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
