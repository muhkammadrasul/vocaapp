import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const single = process.env.SINGLEFILE === '1';
  // Cloud sync is compiled in only when both Supabase variables are present
  // (and never in the single-file preview build).
  const cloud = !single && !!env.VITE_SUPABASE_URL && !!env.VITE_SUPABASE_ANON_KEY;
  return {
    base: './',
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    define: {
      __CLOUD__: JSON.stringify(cloud),
      __SINGLE__: JSON.stringify(single),
    },
    build: { target: 'es2020' },
  };
});
