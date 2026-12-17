import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import wgsl from '@vgpu/wgsl/loader-vite'
import os from 'node:os'

// `base` must match the GitHub repo name so assets load on
// https://marcs12.github.io/advent-26/
//
// `npm run dev:quest` serves over HTTPS on your Wi-Fi so the Quest
// browser can open it (WebXR only works on https pages).
// In dev, /advent-26/xr (no slash) would show the calendar. Add the slash.
const addSlash = {
  name: 'add-slash',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query = ''] = req.url.split('?')
      if (/\/(xr|invite)$/.test(path)) {
        res.statusCode = 302
        res.setHeader('Location', `${path}/${query && '?' + query}`)
        return res.end()
      }
      next()
    })
  },
}

// With `npm run dev:quest`, print a one-click link that opens the film on your
// Quest (Meta's Web Launch: you pick your headset, it opens in Quest Browser).
const questLink = {
  name: 'quest-link',
  configureServer(server) {
    server.httpServer?.once('listening', () => {
      const port = server.config.server.port ?? 5173
      const ip = Object.values(os.networkInterfaces())
        .flat()
        .find((a) => a && a.family === 'IPv4' && !a.internal)?.address
      if (!ip) return
      const url = `https://${ip}:${port}/advent-26/xr/`
      const launch = `https://www.oculus.com/open_url/?url=${encodeURIComponent(url)}`
      setTimeout(() => {
        console.log(`\n  \x1b[35m➜  Open on Quest:\x1b[0m ${launch}`)
        console.log(`  \x1b[2m   (or type ${url} in Quest Browser and bookmark it)\x1b[0m\n`)
      }, 300)
    })
  },
}

export default defineConfig(({ mode }) => ({
  plugins: [
    addSlash,
    react(),
    wgsl(), // lets us `import shader from './foil.wgsl'` for vgpu
    mode === 'quest' && basicSsl(),
    mode === 'quest' && questLink,
  ],
  base: '/advent-26/',
  server: mode === 'quest' ? { host: true } : undefined,
  build: {
    rollupOptions: {
      // Three pages: the calendar, the invite, and the Door 25 film
      input: {
        main: 'index.html',
        invite: 'invite/index.html',
        xr: 'xr/index.html',
      },
    },
  },
}))
