import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const here = import.meta.dirname;

// Local only. The studio binds to localhost and is never built into the site.
export default defineConfig({
  root: here,
  server: {
    host: '127.0.0.1',
    port: 4410,
    strictPort: false,
    // Fonts come from the site's own holding/fonts folder one level up.
    fs: { allow: [resolve(here, '..')] },
  },
  build: {
    outDir: 'out/studio-build',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(here, 'studio/index.html'),
        view: resolve(here, 'studio/view.html'),
        capture: resolve(here, 'studio/capture.html'),
        board: resolve(here, 'studio/board.html'),
      },
    },
  },
});
