import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `base` must match the GitHub repo name so assets load on
// https://marcs12.github.io/advent-26/
export default defineConfig({
  plugins: [react()],
  base: '/advent-26/',
})
