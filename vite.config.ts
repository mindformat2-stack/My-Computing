import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies any non-bundled src/assets files if referenced via root-relative
      // "/src/assets/..." URLs while skipping images already emitted into dist/assets/.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const distBundledAssets = path.join(distDir, 'assets');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distSrcAssets = path.join(distDir, 'src/assets');
          if (!fs.existsSync(distDir) || !fs.existsSync(srcAssets)) return;

          const bundledFiles = fs.existsSync(distBundledAssets)
            ? fs.readdirSync(distBundledAssets)
            : [];

          const isAlreadyBundled = (fileName: string): boolean => {
            const ext = path.extname(fileName);
            const base = path.basename(fileName, ext);
            return bundledFiles.some(
              (f) => f === fileName || (f.startsWith(`${base}-`) && f.endsWith(ext))
            );
          };

          const copyIfUnbundled = (srcDir: string, outDir: string) => {
            for (const entry of fs.readdirSync(srcDir, {withFileTypes: true})) {
              const srcPath = path.join(srcDir, entry.name);
              const outPath = path.join(outDir, entry.name);
              if (entry.isDirectory()) {
                copyIfUnbundled(srcPath, outPath);
              } else if (!isAlreadyBundled(entry.name)) {
                fs.mkdirSync(outDir, {recursive: true});
                fs.copyFileSync(srcPath, outPath);
              }
            }
          };

          copyIfUnbundled(srcAssets, distSrcAssets);
        },
      },
    ],
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase')) return 'vendor-firebase';
              if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
              if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-pdf';
              if (id.includes('motion')) return 'vendor-motion';
              if (id.includes('lucide-react')) return 'vendor-icons';
              if (id.includes('react')) return 'vendor-react';
            }
            if (id.includes('/src/data/curriculum')) return 'data-curriculum';
            if (
              id.includes('/src/data/scratchVisualLibrary') ||
              id.includes('/src/data/ks2ToolsLibrary')
            ) {
              return 'data-visual-libraries';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      ws: process.env.DISABLE_HMR === 'true' ? false : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
