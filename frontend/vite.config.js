import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

export default defineConfig({
  base: process.env.NODE_ENV === 'production' ? '/sap-stock-formatter/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    nodePolyfills({
      // ExcelJS uses these Node built-ins internally
      include: ['buffer', 'stream', 'events', 'util', 'path', 'assert', 'process'],
      globals: { Buffer: true, process: true },
    }),
  ],
  build: {
    // Increase chunk size warning threshold — exceljs is large
    chunkSizeWarningLimit: 3000,
  },
})
