import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

import ckeditor5 from '@ckeditor/vite-plugin-ckeditor5';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Development-only guard: while a hosted YouTube PV/ED is playing, keep Vite
 * HMR update messages queued instead of letting Vue hot-reload the reader.
 * A component hot-reload recreates the `<iframe>`, which makes YouTube start
 * the video over from 0:00. The queue is flushed once playback/overlay ends,
 * so source edits still reach the running reader without interrupting video.
 */
function deferHmrDuringVideo(): Plugin {
  return {
    name: 'gfl-defer-hmr-during-video',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return {
          html,
          tags: [{
            tag: 'script',
            attrs: { type: 'text/javascript' },
            injectTo: 'head-prepend',
            children: `(function () {
  var NativeWebSocket = window.WebSocket;
  if (!NativeWebSocket) return;
  var sockets = [];
  function isViteSocket(url) {
    try {
      var parsed = new URL(String(url), window.location.href);
      return parsed.host === window.location.host;
    } catch (error) {
      return false;
    }
  }
  window.gflVideoPlaying = false;
  window.gflHmrQueue = [];
  window.gflFlushHmr = function () {
    if (window.gflVideoPlaying) return;
    var queue = window.gflHmrQueue.splice(0);
    if (!queue.length) return;
    var target = null;
    for (var i = sockets.length - 1; i >= 0; i -= 1) {
      if (sockets[i].readyState === 1) { target = sockets[i]; break; }
    }
    queue.forEach(function (item) {
      var socket = item.socket.readyState === 1 ? item.socket : target;
      if (!socket) return;
      socket.dispatchEvent(new MessageEvent('message', {
        data: item.data, origin: item.origin, lastEventId: item.lastEventId, ports: item.ports,
      }));
    });
  };
  window.WebSocket = function (url, protocols) {
    var socket = protocols === undefined
      ? new NativeWebSocket(url) : new NativeWebSocket(url, protocols);
    if (isViteSocket(url)) {
      sockets.push(socket);
      socket.addEventListener('message', function (event) {
        if (!window.gflVideoPlaying) return;
        var payload;
        try { payload = JSON.parse(event.data); } catch (error) { return; }
        if (!payload || typeof payload.type !== 'string') return;
        if (payload.type !== 'update' && payload.type !== 'prune'
          && payload.type !== 'full-reload') return;
        event.stopImmediatePropagation();
        window.gflHmrQueue.push({
          socket: socket, data: event.data, origin: event.origin,
          lastEventId: event.lastEventId, ports: event.ports ? Array.prototype.slice.call(event.ports) : [],
        });
      });
      socket.addEventListener('close', function () {
        var index = sockets.indexOf(socket);
        if (index >= 0) sockets.splice(index, 1);
      });
    }
    return socket;
  };
  window.WebSocket.prototype = NativeWebSocket.prototype;
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (key) {
    window.WebSocket[key] = NativeWebSocket[key];
  });
})();`,
          }],
        };
      },
    },
  };
}

/**
 * Production builds emit sw-assets.json so public/sw.js can precache every
 * hashed app chunk (including lazy reader/editor chunks) during install.
 */
function serviceWorkerPrecacheList(enabled: boolean): Plugin {
  return {
    name: 'gfl-sw-precache-list',
    apply: 'build',
    generateBundle(_options, bundle) {
      if (!enabled) {
        return;
      }
      const assets = Object.keys(bundle)
        .filter((name) => /^assets\/.+\.(js|css)$/.test(name))
        .sort();
      this.emitFile({
        type: 'asset',
        fileName: 'sw-assets.json',
        source: `${JSON.stringify(assets)}\n`,
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const BUILD_VIEWER = process.env.BUILD_TARGET === 'viewer' || mode === 'viewer';
  return {
    base: './',
    // GitHub Pages builds set VITE_REMOTE_MEDIA=1. Default to the same remote
    // mirrors on fresh local checkouts (where public/images and public/audio
    // are gitignored); set VITE_REMOTE_MEDIA=0 to use a local asset mirror.
    define: mode === 'test' ? undefined : {
      'import.meta.env.VITE_REMOTE_MEDIA': JSON.stringify(
        process.env.VITE_REMOTE_MEDIA ?? '1',
      ),
    },
    plugins: [
      deferHmrDuringVideo(),
      ckeditor5({ theme: require.resolve('@ckeditor/ckeditor5-theme-lark') }),
      vue(),
      serviceWorkerPrecacheList(!BUILD_VIEWER),
      BUILD_VIEWER && viteSingleFile({}),
    ],
    build: {
      outDir: BUILD_VIEWER ? 'viewer' : 'dist',
      copyPublicDir: !BUILD_VIEWER,
      rollupOptions: {
        input: BUILD_VIEWER ? {
          viewer: fileURLToPath(new URL('./viewer.html', import.meta.url)),
        } : {
          home: fileURLToPath(new URL('./index.html', import.meta.url)),
          editor: fileURLToPath(new URL('./editor.html', import.meta.url)),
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
          '**/public/search/**',
        ],
      },
    },
  };
});
