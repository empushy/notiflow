import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
// This repo is PUBLIC and dist/ is served to every visitor. Never copy the build
// machine's process.env into the bundle (it used to: that shipped every env var of the
// build box, Vercel's build tokens included). App code reads public config through
// import.meta.env, which Vite limits to VITE_* names (envPrefix below). Libraries that
// look at process.env only get NODE_ENV. scripts/check_dist_secrets.mjs runs after every
// build and fails it if a non-public env name or a key-shaped string reaches dist/.
export default defineConfig(({ mode }) => ({
  envPrefix: 'VITE_',
  define: {
    'process.env': JSON.stringify({ NODE_ENV: mode === 'production' ? 'production' : 'development' }),
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@tailwindConfig': path.resolve(__dirname, 'tailwind.config.js'),
    },
  },
  optimizeDeps: {
    include: [
      '@tailwindConfig',
    ]
  },
  build: {
    commonjsOptions: {
      transformMixedEsModules: true,
    }
  }
}))
