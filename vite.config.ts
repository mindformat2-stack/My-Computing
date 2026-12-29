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
            if (id.includes('vite/preload-helper') || id.includes('\0vite/')) {
              return 'vendor-runtime';
            }
            if (id.includes('node_modules')) {
              // Pin React core runtime (including CJS proxy IDs) so lazy chunks never absorb require_react
              if (
                /[\\/]node_modules[\\/](?:react|react-dom|scheduler)(?:[\\/]|$)/.test(id)
              ) {
                return 'vendor-react';
              }
              if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'vendor-three';
              if (/[\\/]node_modules[\\/](?:firebase|@firebase)[\\/]/.test(id)) return 'vendor-firebase';
              if (/[\\/]node_modules[\\/](?:motion|framer-motion)[\\/]/.test(id)) return 'vendor-motion';
              if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) return 'vendor-icons';
            }
            if (id.includes('/src/data/curriculumY3')) return 'data-curriculum-y3';
            if (id.includes('/src/data/curriculumY4')) return 'data-curriculum-y4';
            if (id.includes('/src/data/curriculumY5')) return 'data-curriculum-y5';
            if (id.includes('/src/data/curriculumY6')) return 'data-curriculum-y6';
            if (id.includes('/src/data/curriculumTerm1')) return 'data-curriculum-term1';
            if (id.includes('/src/data/nisStudents')) return 'data-nis-students';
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
