import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-180.png'],
      manifest: {
        name: 'Task Garden',
        short_name: 'Task Garden',
        description: 'Build a 7 × 7 garden and grow sunflowers.',
        theme_color: '#194c3b',
        background_color: '#81d3fa',
        display: 'standalone',
        icons: [192, 512].map(size => ({
          src: 'icon-' + size + '.png',
          sizes: size + 'x' + size,
          type: 'image/png',
        })),
      },
    }),
  ],
})
