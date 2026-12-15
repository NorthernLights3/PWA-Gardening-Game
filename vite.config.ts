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
        name: 'Pocket Garden',
        short_name: 'Garden',
        description: 'Water a tiny garden and grow a sunflower.',
        theme_color: '#194c3b',
        background_color: '#faf6e8',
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
