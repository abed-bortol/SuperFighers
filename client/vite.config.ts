import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  // `npm run dev` works together with `npm run server`
  server: { proxy: { '/info': 'http://localhost:3000', '/ws': { target: 'ws://localhost:3000', ws: true } } },
  plugins: [viteSingleFile()], build: { outDir: '../dist', emptyOutDir: true } });
