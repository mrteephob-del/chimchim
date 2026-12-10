import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo.png', 'pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Taste Test Logger — บันทึกผลชิมสินค้า',
        short_name: 'ชิมชิม',
        description: 'แอปบันทึกผลการชิมสินค้าแบบ Offline 100% พร้อม Export ไฟล์ Excel (.xlsx) และสูตรคำนวณอัตโนมัติ',
        theme_color: '#ffffff',
        background_color: '#f4f6f8',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'th',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          xlsx: ['xlsx-js-style'],
        },
      },
    },
  },
  optimizeDeps: {
    include: ['xlsx-js-style'],
  },
});
