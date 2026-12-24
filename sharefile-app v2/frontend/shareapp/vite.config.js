import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'no-upload-timeout',
      configureServer(server) {
        if (server.httpServer) server.httpServer.requestTimeout = 0
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:5000', ws: true } },
  },
})