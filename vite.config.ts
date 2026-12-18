import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Served from GitHub Pages at https://ferasalmomani.github.io/budgetly/
export default defineConfig({
  base: '/budgetly/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 700 },
})
