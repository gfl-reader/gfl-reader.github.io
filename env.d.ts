/// <reference types="vite/client" />

declare module '*.svg?raw&comm-reload=2' {
  const src: string;
  export default src;
}

interface Window {
  /** Official Live2D Cubism Core for Web global (public/vendor/live2dcubismcore.min.js). */
  Live2DCubismCore?: unknown;
}
