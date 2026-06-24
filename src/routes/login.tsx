import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import bs58 from "bs58";

import { loginPlayer, issueChallenge } from "./auth/login.functions";
import { claimUsername } from "./auth/claim-username.functions";
import { checkWalletGate } from "./auth/gate.functions";
import { buildChallengeMessage, type SiwsChallenge } from "@/lib/siws";
import { useAuth } from "@/providers/auth-provider";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Enter Mareth — Wallet Sign-In" },
      {
        name: "description",
        content:
          "Connect your Solana wallet to enter Mareth. Hold the required token balance, claim your username, and dive the abyss.",
      },
      { property: "og:title", content: "Enter Mareth — Wallet Sign-In" },
      {
        property: "og:description",
        content:
          "Connect your Solana wallet to enter Mareth. Server-authoritative, cheat-proof, no gas to sign in.",
      },
    ],
  }),
  component: LoginPage,
});

type Phase =
  | "idle"           // wallet not yet connected / not yet checked
  | "checking-gate"  // running on-chain balance check
  | "signing-in"     // first signature (login)
  | "username"       // new wallet — collecting handle
  | "claiming"       // second signature (claim username)
  | "error"
  | "done";

function LoginPage() {
  const navigate = useNavigate();
  const { setProfile } = useAuth();
  const { publicKey, signMessage, connected, disconnect } = useWallet();
  const { setVisible } = useWalletModal();

  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pendingChallenge, setPendingChallenge] = useState<SiwsChallenge | null>(null);
  const [pendingSignature, setPendingSignature] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [gateInfo, setGateInfo] = useState<{ uiAmount: number; minimum: number } | null>(null);

  const walletAddress = useMemo(() => publicKey?.toBase58() ?? null, [publicKey]);
  const busy =
    phase === "checking-gate" || phase === "signing-in" || phase === "claiming";

  // Step 3: signature + loginPlayer. Branches into auto-login or username prompt.
  const performSignIn = useCallback(
    async (wallet: string): Promise<void> => {
      if (!signMessage) {
        setError("This wallet doesn't support message signing.");
        setPhase("error");
        return;
      }
      setPhase("signing-in");
      const challenge = await issueChallenge({
        data: { wallet, domain: window.location.host },
      });
      const message = buildChallengeMessage(challenge);
      const sigBytes = await signMessage(new TextEncoder().encode(message));
      const signatureBase58 = bs58.encode(sigBytes);

      const result = await loginPlayer({
        data: { challenge, signatureBase58 },
      });

      if (result.status === "ok") {
        setProfile({
          wallet: result.profile.wallet,
          username: result.profile.username,
          scrap: result.profile.scrap,
          biolumen: result.profile.biolumen,
          level: result.profile.level,
        });
        setPhase("done");
        navigate({ to: "/game" });
        return;
      }
      if (result.status === "username-required") {
        setPendingChallenge(challenge);
        setPendingSignature(signatureBase58);
        setPhase("username");
        return;
      }
      if (result.status === "gate-insufficient") {
        setGateInfo({ uiAmount: result.uiAmount, minimum: result.minimum });
        setError(
          `You hold ${result.uiAmount.toLocaleString()} gate tokens — ${result.minimum.toLocaleString()} required.`,
        );
        setPhase("error");
        return;
      }
      if (result.status === "invalid-signature") {
        setError("Signature verification failed. Please try signing again.");
        setPhase("error");
        return;
      }
      setError("Your sign-in challenge expired. Please try again.");
      setPhase("error");
    },
    [signMessage, setProfile, navigate],
  );

  // Step 1+2: connect wallet (if needed), then gate check (no signature yet).
  const onPlay = useCallback(async () => {
    setError(null);
    setGateInfo(null);

    if (!connected || !walletAddress) {
      setVisible(true);
      return;
    }

    try {
      setPhase("checking-gate");
      const gate = await checkWalletGate({ data: { wallet: walletAddress } });
      if (!gate.passed) {
        setGateInfo({ uiAmount: gate.uiAmount, minimum: gate.minimum });
        setError(
          `You hold ${gate.uiAmount.toLocaleString()} gate tokens — ${gate.minimum.toLocaleString()} required to play.`,
        );
        setPhase("error");
        return;
      }
      // Gate cleared — proceed to signature step.
      await performSignIn(walletAddress);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    }
  }, [connected, walletAddress, setVisible, performSignIn]);

  // Step 4: new wallet — sign a fresh challenge and claim the username.
  const submitUsername = useCallback(async () => {
    if (!pendingChallenge || !pendingSignature) return;
    setError(null);
    try {
      setPhase("claiming");
      // The pendingChallenge may have just expired by the time the user types
      // a name; mint a fresh one and have them sign again. This is the
      // explicit "second signature" the flow promises new players.
      if (!signMessage || !walletAddress) {
        setError("Wallet disconnected. Please reconnect and try again.");
        setPhase("error");
        return;
      }
      const challenge = await issueChallenge({
        data: { wallet: walletAddress, domain: window.location.host },
      });
      const message = buildChallengeMessage(challenge);
      const sigBytes = await signMessage(new TextEncoder().encode(message));
      const signatureBase58 = bs58.encode(sigBytes);

      const result = await claimUsername({
        data: { challenge, signatureBase58, username },
      });
      if (result.status === "ok" || result.status === "wallet-already-claimed") {
        setProfile({
          wallet: result.profile.wallet,
          username: result.profile.username,
          scrap: result.profile.scrap,
          biolumen: result.profile.biolumen,
          level: result.profile.level,
        });
        setPhase("done");
        navigate({ to: "/game" });
        return;
      }
      if (result.status === "username-taken") {
        setError("That username is already taken — pick another.");
        setPhase("username");
        return;
      }
      if (result.status === "gate-insufficient") {
        setGateInfo({ uiAmount: result.uiAmount, minimum: result.minimum });
        setError(
          `You hold ${result.uiAmount.toLocaleString()} gate tokens — ${result.minimum.toLocaleString()} required.`,
        );
        setPhase("error");
        return;
      }
      setError(`Couldn't claim username: ${result.status}`);
      setPhase("username");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("username");
    }
  }, [
    pendingChallenge,
    pendingSignature,
    username,
    signMessage,
    walletAddress,
    setProfile,
    navigate,
  ]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-abyss-deep text-foreground">
      {/* Abyssal atmosphere layers */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-[10%] -top-[20%] h-[60%] w-[60%] rounded-full bg-glow/10 opacity-40 blur-[120px] animate-pulse-glow" />
        <div className="absolute -right-[5%] -bottom-[10%] h-[50%] w-[50%] rounded-full bg-pearl/10 opacity-30 blur-[150px] animate-pulse-glow [animation-delay:2s]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,var(--abyss-deep)_90%)]" />
      </div>

      <main className="relative mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:gap-8">
        {/* Left — lore & pitch */}
        <section className="space-y-12 lg:col-span-7 lg:pr-12">
          <header className="space-y-3">
            <h1 className="font-display text-6xl font-black tracking-widest text-glow text-glow lg:text-8xl">
              MARETH
            </h1>
            <p className="font-display text-xs uppercase tracking-[0.5em] text-pearl/60 lg:text-sm">
              Kingdoms of the Abyss
            </p>
          </header>

          <div className="max-w-xl space-y-8">
            <p className="text-lg font-light leading-relaxed text-muted-foreground lg:text-xl">
              A <span className="font-semibold text-glow">play-to-earn</span> idle RPG. Your reef
              mines and war pod hunts <span className="font-semibold text-glow">24/7</span> — even
              while you're away — and pays out real{" "}
              <span className="font-semibold text-pearl">$PEARL</span> from a shared on-chain pool.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FeatureTile label="Auto-Combat" value="24 / 7 Efficiency" tone="glow" />
              <FeatureTile label="Yield Earned" value="$PEARL Assets" tone="pearl" />
              <FeatureTile label="Protocol" value="Cheat-Proof" tone="glow" />
            </div>
          </div>

          <div className="max-w-md rounded-r-lg border-l-2 border-pearl/40 bg-pearl/5 p-5">
            <div className="mb-2 flex items-center gap-3 text-pearl/90">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <span className="font-display text-xs font-bold uppercase tracking-[0.2em]">
                Fair Play Guardian
              </span>
            </div>
            <p className="text-sm italic leading-relaxed text-muted-foreground">
              One diver per wallet. Multi-accounting breaks the tides — keep it to a single hero so
              the abyss stays fair.
            </p>
          </div>
        </section>

        {/* Right — action card */}
        <section className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-3xl border border-glow/15 bg-abyss/60 p-8 shadow-deep backdrop-blur-2xl lg:p-12">
            <div className="pointer-events-none absolute -right-24 -top-24 h-48 w-48 rounded-full bg-glow/15 blur-[60px]" />

            <div className="relative space-y-8">
              <div className="space-y-2 text-center">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-glow/25 bg-glow/10 px-3 py-1">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-glow shadow-[0_0_8px_var(--glow)]" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-glow">
                    Server Authoritative
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-foreground">
                  Wallet Sign-In
                </h2>
              </div>

              {connected && walletAddress && (
                <div className="rounded-lg border border-glow/20 bg-glow/5 px-3 py-2 text-center font-mono text-[11px] tracking-wider text-glow/90">
                  {walletAddress.slice(0, 6)}…{walletAddress.slice(-6)}
                  <button
                    type="button"
                    onClick={() => disconnect()}
                    className="ml-2 text-muted-foreground hover:text-glow"
                  >
                    disconnect
                  </button>
                </div>
              )}

              {phase !== "username" && (
                <button
                  type="button"
                  onClick={onPlay}
                  disabled={busy}
                  className="group relative flex w-full items-center justify-center gap-3 rounded-xl bg-glow py-5 font-display text-sm font-bold tracking-widest text-abyss-deep shadow-glow transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-70"
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  {phase === "checking-gate"
                    ? "CHECKING BALANCE…"
                    : phase === "signing-in"
                      ? "AWAITING SIGNATURE…"
                      : !connected
                        ? "CONNECT SOLANA WALLET"
                        : "PLAY"}
                </button>
              )}

              {phase === "username" && (
                <div className="space-y-3">
                  <label className="block font-display text-[10px] uppercase tracking-widest text-pearl/80">
                    Claim your diver name
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="3–20 chars, A–Z / 0–9 / _"
                    className="w-full rounded-lg border border-glow/20 bg-abyss/60 px-4 py-3 font-mono text-sm text-foreground outline-none focus:border-glow/60"
                    maxLength={20}
                  />
                  <button
                    type="button"
                    onClick={submitUsername}
                    disabled={
                      !/^[a-zA-Z0-9_]{3,20}$/.test(username) || phase !== "username"
                    }
                    className="w-full rounded-xl bg-glow py-4 font-display text-sm font-bold tracking-widest text-abyss-deep shadow-glow transition-all hover:brightness-110 disabled:opacity-40"
                  >
                    {(phase as Phase) === "claiming"
                      ? "AWAITING SIGNATURE…"
                      : "SIGN & CLAIM"}
                  </button>
                  <p className="text-center text-[10px] uppercase tracking-widest text-muted-foreground">
                    You'll be asked to sign one more time to prove ownership.
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-xs leading-relaxed text-red-300">
                  {error}
                  {gateInfo && (
                    <p className="mt-1 text-[10px] uppercase tracking-widest text-red-300/70">
                      Held: {gateInfo.uiAmount.toLocaleString()} · Required:{" "}
                      {gateInfo.minimum.toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-center gap-4 opacity-60 transition-opacity hover:opacity-100">
                <WalletBadge name="Phantom" />
                <WalletBadge name="Solflare" />
              </div>

              <div className="space-y-4 border-t border-white/5 pt-4">
                <p className="text-center text-xs leading-relaxed text-muted-foreground">
                  Signing is <span className="font-semibold text-foreground">free</span> — it proves
                  ownership and{" "}
                  <span className="font-semibold text-foreground">never moves funds</span> or costs
                  gas.
                </p>
                <p className="text-center text-[10px] uppercase tracking-widest text-pearl/70">
                  Required: token balance must meet the gate minimum
                </p>
              </div>

              <div className="flex flex-col items-center gap-4 pt-6">
                <div className="flex w-full items-center gap-4 opacity-30">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent to-muted-foreground" />
                  <span className="font-display text-[10px] uppercase tracking-[0.3em]">
                    Or just explore
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-l from-transparent to-muted-foreground" />
                </div>
                <Link
                  to="/"
                  className="group flex items-center gap-2 font-display text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-glow"
                >
                  <svg
                    className="h-4 w-4 transition-transform group-hover:-translate-x-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  Back to Surface
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function FeatureTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "glow" | "pearl";
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-abyss/40 p-4">
      <p className="mb-1 font-display text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p
        className={`font-display text-sm ${
          tone === "glow" ? "text-glow" : "text-pearl"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function WalletBadge({ name }: { name: string }) {
  return (
    <span className="border-b border-white/20 pb-0.5 font-display text-[10px] uppercase tracking-wide text-muted-foreground">
      {name}
    </span>
  );
}
