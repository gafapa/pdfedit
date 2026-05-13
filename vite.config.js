import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/pdfedit/',
  plugins: [react()],
  optimizeDeps: {
    include: ['pdfjs-dist'],
  },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        assetFileNames(assetInfo) {
          if (assetInfo.names?.some((name) => name.includes('pdf.worker'))) {
            return 'assets/[name]-[hash].js'
          }

          return 'assets/[name]-[hash][extname]'
        },
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/')

          if (normalizedId.includes('pdfjs-dist')) return 'pdfjs'
          if (normalizedId.includes('/node_modules/@pdf-lib/fontkit/')) return 'fontkit'
          if (normalizedId.includes('/node_modules/pdf-lib/')) return 'pdf-lib'
          if (normalizedId.includes('/node_modules/@pdf-lib/')) return 'pdf-lib'
          if (normalizedId.includes('/node_modules/react')) return 'react-vendor'
        },
      },
    },
  },
})
