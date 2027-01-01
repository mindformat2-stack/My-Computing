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
      // Copies only non-bundled src/assets files explicitly referenced via root-relative
      // "/src/assets/..." URLs in src/ or index.html, keeping dist/ lean.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const distBundledAssets = path.join(distDir, 'assets');
          const srcDir = path.resolve(rootDir, 'src');
          const srcAssets = path.join(srcDir, 'assets');
          const distSrcAssets = path.join(distDir, 'src/assets');
          if (!fs.existsSync(distDir) || !fs.existsSync(srcAssets)) return;

          const referencedPaths = new Set<string>();
          const scanForRefs = (dir: string) => {
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                if (entry.name === 'assets' || entry.name === '__tests__') continue;
                scanForRefs(full);
              } else if (/\.(?:tsx?|jsx?|html|css)$/.test(entry.name)) {
                const content = fs.readFileSync(full, 'utf8');
                for (const match of content.matchAll(/\/src\/assets\/[A-Za-z0-9_./-]+/g)) {
                  referencedPaths.add(match[0].slice('/src/assets/'.length));
                }
              }
            }
          };
          scanForRefs(srcDir);
          const indexHtml = path.join(rootDir, 'index.html');
          if (fs.existsSync(indexHtml)) {
            const content = fs.readFileSync(indexHtml, 'utf8');
            for (const match of content.matchAll(/\/src\/assets\/[A-Za-z0-9_./-]+/g)) {
              referencedPaths.add(match[0].slice('/src/assets/'.length));
            }
          }

          if (referencedPaths.size === 0) return;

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

          for (const relPath of referencedPaths) {
            const srcPath = path.join(srcAssets, relPath);
            if (!fs.existsSync(srcPath) || isAlreadyBundled(path.basename(srcPath))) continue;
            const outPath = path.join(distSrcAssets, relPath);
            fs.mkdirSync(path.dirname(outPath), {recursive: true});
            fs.copyFileSync(srcPath, outPath);
          }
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
            if (
              id.includes('/src/components/shared/FlagshipRealWorldSimulations') ||
              id.includes('/src/components/shared/AnimatedConceptWalkthrough')
            ) {
              return 'ks2-simulators';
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
