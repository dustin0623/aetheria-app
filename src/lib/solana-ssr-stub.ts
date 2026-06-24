/**
 * SSR stub for browser-only @solana/wallet-adapter-* and @solana/web3.js imports.
 * Those packages depend on rpc-websockets which cannot be bundled for non-browser
 * targets. The real modules only run in the browser bundle. This file is what
 * the build sees in their place on non-client environments.
 *
 * Anything that touches these imports server-side goes through the proxied no-op
 * returned by `stub()` — accessing any property returns another no-op, calling
 * it does nothing, instantiating it returns an empty object. Hooks return safe
 * defaults so any SSR pass or Node.js import does not throw.
 */

const noop = () => {};

function stub(): unknown {
  return new Proxy(noop, {
    get: (_t, prop) => {
      if (prop === Symbol.toPrimitive || prop === 'toString') return noop
      return stub()
    },
    apply: () => stub(),
    construct: () => ({}),
  })
}

const handler: ProxyHandler<typeof noop> = {
  get(_target, prop) {
    if (prop === 'useWallet') {
      return () => ({
        publicKey: null,
        connected: false,
        signMessage: undefined,
        disconnect: noop,
      })
    }
    if (prop === 'useWalletModal') {
      return () => ({ setVisible: noop, visible: false })
    }
    if (prop === 'useConnection') {
      return () => ({ connection: null })
    }
    return stub()
  },
}

const proxied = new Proxy(noop, handler)

export default proxied
export const useWallet = (proxied as unknown as { useWallet: unknown }).useWallet
export const useWalletModal = (proxied as unknown as { useWalletModal: unknown }).useWalletModal
export const useConnection = (proxied as unknown as { useConnection: unknown }).useConnection
export const ConnectionProvider = proxied
export const WalletProvider = proxied
export const WalletModalProvider = proxied
export const PhantomWalletAdapter = proxied
export const SolflareWalletAdapter = proxied
export const Connection = proxied
export const PublicKey = proxied
export const Keypair = proxied
export const Transaction = proxied
export const sendAndConfirmTransaction = proxied
