import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    define: {
      __BAKERSBUDDY_SUPABASE_URL__: JSON.stringify(env.BAKERSBUDDY_SUPABASE_URL ?? ''),
      __BAKERSBUDDY_SUPABASE_ANON_KEY__: JSON.stringify(env.BAKERSBUDDY_SUPABASE_ANON_KEY ?? ''),
    },
    server: {
      host: '0.0.0.0',
    },
    preview: {
      host: '0.0.0.0',
    },
  }
})
