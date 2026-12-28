import { defineConfig, type Plugin } from 'vite'
import preact from '@preact/preset-vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { VitePWA } from 'vite-plugin-pwa'

// Nell'app pubblicata il browser blocca ogni contatto con siti diversi da questi.
const POLICY = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https:",
  "connect-src 'self' https://api.chess.com https://lichess.org", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ')
const policy = (): Plugin => ({
  name: 'policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
})

// Il telefono apre la telecamera solo in https: "npm run telefono" usa un certificato fatto in casa.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    preact(),
    policy(),
    ...(mode === 'telefono' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Taccuino di scacchi',
        short_name: 'Taccuino',
        description: 'Rivedi le tue partite, allenati con le tattiche e leggi le partite celebri.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#10242a',
        theme_color: '#10242a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
}))
