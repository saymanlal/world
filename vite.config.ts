import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const CESIUM_SRC = resolve(__dirname, 'node_modules/cesium/Build/Cesium');
const CESIUM_DIRS = ['Assets', 'ThirdParty', 'Widgets', 'Workers'] as const;
const MIME: Record<string, string> = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.xml': 'application/xml',
};

function cesiumLazyAssets(): Plugin {
  return {
    name: 'cesium-lazy-assets',
    configureServer(server) {
      server.middlewares.use('/cesium', (req, res, next) => {
        const cleanUrl = (req.url ?? '/').split('?')[0] ?? '/';
        const filePath = join(CESIUM_SRC, cleanUrl);
        if (!filePath.startsWith(CESIUM_SRC) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
          next();
          return;
        }
        res.setHeader('Content-Type', MIME[extname(filePath)] ?? 'application/octet-stream');
        createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? resolve(__dirname, 'dist');
      for (const dir of CESIUM_DIRS) {
        cpSync(join(CESIUM_SRC, dir), join(outDir, 'cesium', dir), { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), cesiumLazyAssets()],
  define: {
    CESIUM_BASE_URL: JSON.stringify('/cesium'),
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
          three: ['three'],
          react: ['react', 'react-dom', 'zustand'],
        },
      },
    },
  },
});
