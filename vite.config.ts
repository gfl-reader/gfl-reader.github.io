import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

import ckeditor5 from '@ckeditor/vite-plugin-ckeditor5';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const BUILD_VIEWER = process.env.BUILD_TARGET === 'viewer' || mode === 'viewer';
  return {
    base: './',
    plugins: [
      ckeditor5({ theme: require.resolve('@ckeditor/ckeditor5-theme-lark') }),
      vue(),
      BUILD_VIEWER && viteSingleFile({}),
    ],
    build: {
      outDir: BUILD_VIEWER ? 'viewer' : 'dist',
      copyPublicDir: !BUILD_VIEWER,
      rollupOptions: {
        input: BUILD_VIEWER ? {
          viewer: fileURLToPath(new URL('./viewer.html', import.meta.url)),
        } : {
          editor: fileURLToPath(new URL('./index.html', import.meta.url)),
          simulator: fileURLToPath(new URL('./simulator.html', import.meta.url)),
          covers: fileURLToPath(new URL('./covers.html', import.meta.url)),
        },
      },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      watch: {
        // Atomic-save temp files and local scratch data are not source files
        // and can make the file watcher fail on Windows.
        ignored: [
          '**/.scratch/**',
          '**/.*.tmpdir/**',
          '**/*.zip',
          '**/public/stories/**',
          '**/public/stories-cn/**',
          '**/public/images/**',
          '**/public/audio/**',
          '**/public/covers/**',
        ],
      },
    },
  };
});
