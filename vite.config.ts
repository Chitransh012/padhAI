import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      // Don't watch Amplify's sandbox build output: on Windows the watcher can lock
      // those files and break `ampx sandbox` / deploys.
      ignored: ['**/.amplify/**'],
    },
  },
})
