import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'
import { marketPlugin } from './server/local-api.js'

export default defineConfig(({ mode }) => {
  const root = process.cwd()
  const env = loadEnv(mode, root, 'GROWW_')
  return {
    plugins: [react(), marketPlugin({ root, growwToken: env.GROWW_ACCESS_TOKEN?.trim(), dataDir: process.env.AXIOM_DATA_DIR })],
    cacheDir: '.axiom/vite',
    optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'] },
    server: {
      host: '127.0.0.1',
      watch: { ignored: ['**/.axiom/**'] },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*', '**/.axiom/ai/**'] },
    },
    preview: { host: '127.0.0.1' },
  }
})
