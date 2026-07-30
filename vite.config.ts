import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base works for GitHub Pages project sites and most static hosts
  // without hard-coding the repository name.
  base: './',
  server: {
    // Honor harness-assigned port (falls back to Vite default 5173)
    port: process.env.PORT ? Number(process.env.PORT) : undefined,
  },
})
