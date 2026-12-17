import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // En développement, /api est relayé vers le backend : pas de CORS à configurer.
  const cible = env.ASPEN_API_URL || 'http://localhost:8080'
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { '/api': { target: cible, changeOrigin: true } } },
  }
})
