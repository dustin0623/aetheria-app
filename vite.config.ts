import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import path from 'node:path'
import type { Plugin } from 'vite'

const SOLANA_STUB = path.resolve(__dirname, 'src/lib/solana-ssr-stub.ts')
const SOLANA_STUB_PATTERN =
  /^(@solana\/(wallet-adapter-(react(-ui)?|phantom|solflare)|web3\.js|spl-token)|rpc-websockets)(\/.*)?$/

function solanaServerStub(): Plugin {
  return {
    name: 'aetheria:solana-stub',
    enforce: 'pre',
    resolveId(source) {
      const envName = (this as unknown as { environment?: { name: string } })
        .environment?.name
      if (envName === 'client') return null
      if (SOLANA_STUB_PATTERN.test(source)) return SOLANA_STUB
      return null
    },
  }
}

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    tailwindcss(),
    tsconfigPaths(),
    solanaServerStub(),
    react(),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
    dedupe: ['react', 'react-dom'],
  },
  envPrefix: ['VITE_', 'APP_'],
  server: { port: 3000 },
})
