import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Same-origin dev proxy to local WordPress. Preserves cookies/headers for WP REST.
      // Dev client uses /nivas/wp-json/... so requests match WordPress COOKIEPATH (/nivas/)
      // and auth cookies are sent by the browser. Target preserves the full /nivas/wp-json path.
      '/nivas/wp-json': {
        target: 'http://localhost',
        changeOrigin: false,
        secure: false,
      },
      '/wp-json': {
        target: 'http://localhost/nivas',
        changeOrigin: false,
        secure: false,
      },
    },
  },
})
