import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import wgsl from '@vgpu/wgsl/loader-vite'

// `base` must match the GitHub repo name so assets load on
// https://marcs12.github.io/advent-26/
export default defineConfig({
  plugins: [
    react(),
    wgsl(), // lets us `import shader from './foil.wgsl'` for vgpu
  ],
  base: '/advent-26/',
  build: {
    rollupOptions: {
      // Two pages: the calendar and the invite (/advent-26/invite/)
      input: {
        main: 'index.html',
        invite: 'invite/index.html',
      },
    },
  },
})
