import { oriel } from '@orieljs/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    oriel({
      framework: 'react',
      // app.tsx starts the Inertia pages; admin.ts starts Live for the admin area.
      input: ['resources/css/app.css', 'resources/js/app.tsx', 'resources/js/admin.ts'],
      ssr: 'resources/js/ssr.tsx',
      obfuscate: true,
    }),
  ],
})
