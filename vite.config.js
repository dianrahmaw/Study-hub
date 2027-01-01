import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 20000,
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[/\\](?:react|react-dom|scheduler)/,
              priority: 30,
            },
            {
              name: 'supabase-vendor',
              test: /node_modules[/\\]@supabase[/\\]/,
              priority: 25,
            },
            {
              name: 'icons-vendor',
              test: /node_modules[/\\]lucide-react/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
})
