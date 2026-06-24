/**
 * Solana Wallet Adapter provider — Phantom + Solflare.
 *
 * Loaded BROWSER-ONLY. The underlying packages (@solana/web3.js,
 * @solana/wallet-adapter-*) depend on rpc-websockets, which does not expose
 * worker/workerd export conditions and therefore cannot be bundled for the
 * Cloudflare Workers SSR/Nitro target. To keep the import graph completely
 * hidden from the bundler we resolve the modules through an opaque dynamic
 * import (`new Function("s", "return import(s)")`) that rolldown / nitro
 * cannot statically analyze. The packages ship only in the browser bundle
 * (via Vite's dev server resolution at runtime in the client).
 */
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";

// Vite rewrites these bare-specifier dynamic imports to proper URLs for the
// client bundle. The SSR/Nitro environment redirects these specifiers to
// `src/lib/solana-ssr-stub.ts` via the `mareth:solana-server-stub` plugin in
// vite.config.ts, so this code is safe to statically reference.
const LazyProvider = lazy(async () => {
  // @solana/web3.js references `Buffer` at module scope. Browsers don't ship
  // a global Buffer, so polyfill it before importing any Solana package.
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
    (import.meta.env.VITE_SOLANA_RPC_URL as string | undefined) ??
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

export function SolanaWalletProvider({ children }: { children: ReactNode }) {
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
