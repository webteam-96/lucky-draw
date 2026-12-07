import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev: the browser only talks to Vite (5173), which forwards /api to the .NET API (5080),
// so the auth cookie is same-origin. Production: set VITE_API_URL to the API site's URL.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': 'http://localhost:5080' },
  },
})
