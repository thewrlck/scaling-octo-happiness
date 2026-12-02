"use client";

import NDK, {
  NDKNip46Signer,
  NDKUser,
  type NDKSigner,
} from "@nostr-dev-kit/ndk";
import {
  getEventHash,
  verifyEvent,
  type Event,
  type EventTemplate,
  type UnsignedEvent,
} from "nostr-tools";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { siteConfig } from "@/config/site";
import { protocolNamespace } from "@/config/protocol";

export type SignerType = "nip07" | "nip46" | "nip55";

type SignerSession = {
  type: SignerType;
  pubkey: string;
};

type SignerContextValue = {
  session: SignerSession | null;
  connecting: boolean;
  error: string | null;
  connectNip07(): Promise<void>;
  connectNip46(bunkerUri: string): Promise<void>;
  connectNip55(): void;
  signEvent(event: EventTemplate): Promise<Event>;
  encrypt(pubkey: string, plaintext: string): Promise<string>;
  decrypt(pubkey: string, ciphertext: string): Promise<string>;
  logout(): void;
};

const SignerContext = createContext<SignerContextValue | null>(null);

const SESSION_KEY = `${protocolNamespace}-signer-session`;
const NIP46_PAYLOAD_KEY = `${protocolNamespace}-nip46-payload`;

function unsignedWithPubkey(
  template: EventTemplate,
  pubkey: string,
): UnsignedEvent {
  return { ...template, pubkey };
}

export function SignerProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SignerSession | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ndkSigner, setNdkSigner] = useState<NDKSigner | null>(null);

  useEffect(() => {
    document.documentElement.dataset.appReady = "true";
    const stored = window.localStorage.getItem(SESSION_KEY);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as SignerSession;
      if (
        !["nip07", "nip46", "nip55"].includes(parsed.type) ||
        !/^[a-f0-9]{64}$/.test(parsed.pubkey)
      ) {
        throw new Error("INVALID_STORED_SESSION");
      }
      if (parsed.type === "nip07") {
        if (!window.nostr) {
          window.localStorage.removeItem(SESSION_KEY);
          return;
        }
        void window.nostr
          .getPublicKey()
          .then((pubkey) => {
            if (!/^[a-f0-9]{64}$/.test(pubkey)) {
              throw new Error("INVALID_SIGNER_PUBKEY");
            }
            const restored = { type: "nip07" as const, pubkey };
            setSession(restored);
            window.localStorage.setItem(
              SESSION_KEY,
              JSON.stringify(restored),
            );
            if (pubkey !== parsed.pubkey) {
              setError("SIGNER_IDENTITY_CHANGED");
            }
          })
          .catch(() => {
            window.localStorage.removeItem(SESSION_KEY);
            setError("NIP07_SESSION_RESTORE_FAILED");
          });
      }

      if (parsed.type === "nip55") {
        queueMicrotask(() => setSession(parsed));
      }

      if (parsed.type === "nip46") {
        const payload = window.localStorage.getItem(NIP46_PAYLOAD_KEY);
        if (!payload) return;
        const ndk = new NDK({ explicitRelayUrls: [...siteConfig.publicRelays] });
        void ndk
          .connect(3500)
          .then(async () => {
            const restored = await NDKNip46Signer.fromPayload(payload, ndk);
            await restored.blockUntilReady();
            setNdkSigner(restored);
            setSession(parsed);
          })
          .catch(() => {
            window.localStorage.removeItem(SESSION_KEY);
            window.localStorage.removeItem(NIP46_PAYLOAD_KEY);
            setError("NIP46_SESSION_RESTORE_FAILED");
          });
      }
    } catch {
      window.localStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(NIP46_PAYLOAD_KEY);
    }
  }, []);

  const persistSession = useCallback((next: SignerSession) => {
    setSession(next);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  }, []);

  const requireActiveNip07Identity = useCallback(
    async (expectedPubkey: string) => {
      if (!window.nostr) throw new Error("NIP-07_EXTENSION_MISSING");
      const activePubkey = await window.nostr.getPublicKey();
      if (!/^[a-f0-9]{64}$/.test(activePubkey)) {
        throw new Error("INVALID_SIGNER_PUBKEY");
      }
      if (activePubkey !== expectedPubkey) {
        persistSession({ type: "nip07", pubkey: activePubkey });
        setError("SIGNER_IDENTITY_CHANGED_RETRY");
        throw new Error("SIGNER_IDENTITY_CHANGED_RETRY");
      }
      return activePubkey;
    },
    [persistSession],
  );

  const connectNip07 = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      if (!window.nostr) {
        throw new Error("NIP-07_EXTENSION_MISSING");
      }
      const pubkey = await window.nostr.getPublicKey();
      if (!/^[a-f0-9]{64}$/.test(pubkey)) {
        throw new Error("INVALID_SIGNER_PUBKEY");
      }
      persistSession({ type: "nip07", pubkey });
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Unable to connect signer";
      setError(message);
      throw cause;
    } finally {
      setConnecting(false);
    }
  }, [persistSession]);

  const connectNip46 = useCallback(
    async (bunkerUri: string) => {
      setConnecting(true);
      setError(null);
      try {
        if (!bunkerUri.startsWith("bunker://")) {
          throw new Error("INVALID_BUNKER_URI");
        }
        if (process.env.NEXT_PUBLIC_E2E === "1") {
          const mock = window.__satsagencyE2ESigner;
          if (!mock) throw new Error("E2E_SIGNER_MISSING");
          persistSession({
            type: "nip46",
            pubkey: await mock.getPublicKey(),
          });
          return;
        }
        const ndk = new NDK({
          explicitRelayUrls: [...siteConfig.publicRelays],
        });
        await ndk.connect(5000);
        const signer = NDKNip46Signer.bunker(ndk, bunkerUri);
        const user = await signer.blockUntilReady();
        if (!/^[a-f0-9]{64}$/.test(user.pubkey)) {
          throw new Error("INVALID_SIGNER_PUBKEY");
        }
        setNdkSigner(signer);
        window.localStorage.setItem(NIP46_PAYLOAD_KEY, signer.toPayload());
        persistSession({ type: "nip46", pubkey: user.pubkey });
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : "Unable to connect bunker";
        setError(message);
        throw cause;
      } finally {
        setConnecting(false);
      }
    },
    [persistSession],
  );

  const connectNip55 = useCallback(() => {
    const callback = new URL(window.location.href);
    callback.hash = "";
    callback.searchParams.set("nip55", "");
    const params = new URLSearchParams({
      type: "get_public_key",
      returnType: "signature",
      compressionType: "none",
      callbackUrl: callback.toString(),
    });
    window.location.href = `nostrsigner:?${params.toString()}`;
  }, []);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("nip55");
    if (!result || !/^[a-f0-9]{64}$/.test(result)) return;
    queueMicrotask(() =>
      persistSession({ type: "nip55", pubkey: result }),
    );
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("nip55");
    window.history.replaceState(
      {},
      "",
      `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`,
    );
  }, [persistSession]);

  const signEvent = useCallback(
    async (template: EventTemplate): Promise<Event> => {
      if (!session) throw new Error("SIGNER_NOT_CONNECTED");
      if (
        process.env.NEXT_PUBLIC_E2E === "1" &&
        session.type === "nip46"
      ) {
        if (!window.__satsagencyE2ESigner) {
          throw new Error("E2E_SIGNER_MISSING");
        }
        return window.__satsagencyE2ESigner.signEvent(template);
      }

      if (session.type === "nip07") {
        const nostr = window.nostr;
        if (!nostr) throw new Error("NIP-07_EXTENSION_MISSING");
        const activePubkey = await requireActiveNip07Identity(session.pubkey);
        const signed = await (
          nostr.signEvent as (event: EventTemplate) => Promise<Event>
        )(template);
        if (signed.pubkey !== activePubkey) {
          throw new Error("SIGNER_IDENTITY_MISMATCH");
        }
        if (process.env.NEXT_PUBLIC_E2E !== "1" && !verifyEvent(signed)) {
          throw new Error("INVALID_SIGNER_SIGNATURE");
        }
        return signed;
      }

      if (session.type === "nip46" && ndkSigner) {
        const unsigned = unsignedWithPubkey(template, session.pubkey);
        const id = getEventHash(unsigned);
        const sig = await ndkSigner.sign({ ...unsigned, id, sig: "" });
        const signed = { ...unsigned, id, sig };
        if (!verifyEvent(signed)) throw new Error("INVALID_SIGNER_SIGNATURE");
        return signed;
      }

      throw new Error("SIGNING_REQUIRES_SIGNER_CALLBACK");
    },
    [ndkSigner, requireActiveNip07Identity, session],
  );

  const encrypt = useCallback(
    async (pubkey: string, plaintext: string) => {
      if (!session) throw new Error("SIGNER_NOT_CONNECTED");
      if (
        process.env.NEXT_PUBLIC_E2E === "1" &&
        session.type === "nip46"
      ) {
        if (!window.__satsagencyE2ESigner) {
          throw new Error("E2E_SIGNER_MISSING");
        }
        return window.__satsagencyE2ESigner.encrypt(pubkey, plaintext);
      }
      if (session.type === "nip07") {
        await requireActiveNip07Identity(session.pubkey);
        if (!window.nostr?.nip44) throw new Error("NIP44_NOT_SUPPORTED");
        return window.nostr.nip44.encrypt(pubkey, plaintext);
      }
      if (session.type === "nip46" && ndkSigner) {
        return ndkSigner.encrypt(
          new NDKUser({ pubkey }),
          plaintext,
          "nip44",
        );
      }
      throw new Error("NIP55_CALLBACK_REQUIRED");
    },
    [ndkSigner, requireActiveNip07Identity, session],
  );

  const decrypt = useCallback(
    async (pubkey: string, ciphertext: string) => {
      if (!session) throw new Error("SIGNER_NOT_CONNECTED");
      if (
        process.env.NEXT_PUBLIC_E2E === "1" &&
        session.type === "nip46"
      ) {
        if (!window.__satsagencyE2ESigner) {
          throw new Error("E2E_SIGNER_MISSING");
        }
        return window.__satsagencyE2ESigner.decrypt(pubkey, ciphertext);
      }
      if (session.type === "nip07") {
        await requireActiveNip07Identity(session.pubkey);
        if (!window.nostr?.nip44) throw new Error("NIP44_NOT_SUPPORTED");
        return window.nostr.nip44.decrypt(pubkey, ciphertext);
      }
      if (session.type === "nip46" && ndkSigner) {
        return ndkSigner.decrypt(
          new NDKUser({ pubkey }),
          ciphertext,
          "nip44",
        );
      }
      throw new Error("NIP55_CALLBACK_REQUIRED");
    },
    [ndkSigner, requireActiveNip07Identity, session],
  );

  const logout = useCallback(() => {
    if (ndkSigner instanceof NDKNip46Signer) ndkSigner.stop();
    setSession(null);
    setNdkSigner(null);
    setError(null);
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(NIP46_PAYLOAD_KEY);
  }, [ndkSigner]);

  const value = useMemo(
    () => ({
      session,
      connecting,
      error,
      connectNip07,
      connectNip46,
      connectNip55,
      signEvent,
      encrypt,
      decrypt,
      logout,
    }),
    [
      connectNip07,
      connectNip46,
      connectNip55,
      connecting,
      decrypt,
      encrypt,
      error,
      logout,
      session,
      signEvent,
    ],
  );

  return (
    <SignerContext.Provider value={value}>{children}</SignerContext.Provider>
  );
}

export function useSigner() {
  const value = useContext(SignerContext);
  if (!value) throw new Error("useSigner must be used inside SignerProvider");
  return value;
}
