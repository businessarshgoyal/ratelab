import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base is set for GitHub Pages project site: https://<user>.github.io/ratelab/
export default defineConfig({
  plugins: [react()],
  base: '/ratelab/',
})
