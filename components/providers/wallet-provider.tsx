"use client";
/**
 * Solana Wallet Adapter provider — Phantom + Solflare.
 *
 * Loaded BROWSER-ONLY via a lazy dynamic import so that the Solana packages
 * (which depend on Node-only APIs like `buffer`, `rpc-websockets`, etc.) are
 * never included in the Next.js SSR bundle.
 */
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";

const LazyProvider = lazy(async () => {
  // @solana/web3.js references `Buffer` at module scope. Polyfill before importing.
  if (typeof window !== "undefined" && !(window as unknown as { Buffer?: unknown }).Buffer) {
    const { Buffer } = await import("buffer");
    (window as unknown as { Buffer: unknown }).Buffer = Buffer;
    (globalThis as unknown as { Buffer: unknown }).Buffer = Buffer;
  }

  const [reactMod, uiMod, phantomMod, solflareMod] = await Promise.all([
    import("@solana/wallet-adapter-react"),
    import("@solana/wallet-adapter-react-ui"),
    import("@solana/wallet-adapter-phantom"),
    import("@solana/wallet-adapter-solflare"),
  ]);

  const { ConnectionProvider, WalletProvider } = reactMod;
  const { WalletModalProvider } = uiMod;

  const endpoint =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.mainnet-beta.solana.com";

  const wallets = [
    new phantomMod.PhantomWalletAdapter(),
    new solflareMod.SolflareWalletAdapter(),
  ];

  return {
    default: ({ children }: { children: ReactNode }) => (
      <ConnectionProvider endpoint={endpoint}>
        <WalletProvider wallets={wallets} autoConnect>
          <WalletModalProvider>{children}</WalletModalProvider>
        </WalletProvider>
      </ConnectionProvider>
    ),
  };
});

export function WalletProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (typeof window === "undefined" || !mounted) {
    return <>{children}</>;
  }

  return (
    <Suspense fallback={<>{children}</>}>
      <LazyProvider>{children}</LazyProvider>
    </Suspense>
  );
}
