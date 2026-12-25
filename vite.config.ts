import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Photos stay separate files, so thumbnails don't bloat the main script.
  build: { assetsInlineLimit: (file) => (file.endsWith('.webp') ? false : undefined) },
})
