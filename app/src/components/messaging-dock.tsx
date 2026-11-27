"use client";

import { MessageCircle } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useChat } from "./chat-context";
import { Messenger } from "./messenger";

export function MessagingDock({ locale }: { locale: Locale }) {
  const chat = useChat();

  return (
    <div className="messaging-dock">
      {chat.dockOpen && (
        <div className="messaging-dock-panel" role="dialog" aria-label="Chat">
          <Messenger
            locale={locale}
            compact
            onClose={chat.closeChat}
          />
        </div>
      )}
      {!chat.dockOpen && (
        <button
          className="messaging-launcher"
          type="button"
          aria-label={locale === "it" ? "Apri chat" : "Open chat"}
          onClick={() => chat.openChat()}
        >
          <MessageCircle size={23} />
          {chat.unreadCount > 0 && (
            <span>{Math.min(chat.unreadCount, 99)}</span>
          )}
        </button>
      )}
    </div>
  );
}
