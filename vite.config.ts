import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the site from /workoutApp/ (and `vite preview` mimics it); the dev server stays at the root.
  base: command === 'build' || isPreview ? '/workoutApp/' : '/',
  plugins: [
    react(),
    VitePWA({
      // A new deploy is picked up the next time the app opens. Workouts save on every change,
      // so the reload that applies it never loses anything.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Lift',
        short_name: 'Lift',
        description: 'Workout templates, routines and logs, stored on your phone.',
        theme_color: '#fdf7ff',
        background_color: '#fdf7ff',
        display: 'standalone',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { port: 3000, strictPort: true, allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app'] },
  preview: { port: 4173, strictPort: true },
}))
