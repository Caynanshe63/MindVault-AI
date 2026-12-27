import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Same-origin API calls in development: the session cookie stays first-party.
    proxy: {
      // API_PROXY lets a second dev server point at another API port.
      '/api': process.env.API_PROXY ?? 'http://localhost:4000',
    },
  },
})
