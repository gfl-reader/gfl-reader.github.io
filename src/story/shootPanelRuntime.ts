/**
 * Lazy loader for the Live2D Cubism 4 runtime used by <ShootPanel>.
 *
 * `Live2DCubismCore` is the official Live2D Cubism Core for Web
 * (https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js),
 * vendored at public/vendor/live2dcubismcore.min.js under the Live2D
 * Proprietary Software License Agreement. It must be evaluated before
 * pixi-live2d-display/cubism4 is imported.
 */

export type ShootPanelPixi = typeof import('pixi.js');
export type ShootPanelLive2D = typeof import('pixi-live2d-display/cubism4');

export interface ShootPanelRuntime {
  readonly PIXI: ShootPanelPixi;
  readonly Live2DModel: ShootPanelLive2D['Live2DModel'];
  readonly MotionPriority: ShootPanelLive2D['MotionPriority'];
  readonly SoundManager: ShootPanelLive2D['SoundManager'];
}

let corePromise: Promise<void> | null = null;
let runtimePromise: Promise<ShootPanelRuntime> | null = null;

function cubismCoreUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return new URL(`${base}vendor/live2dcubismcore.min.js`, document.baseURI).href;
}

function ensureCubismCore(): Promise<void> {
  if (corePromise) return corePromise;
  corePromise = new Promise<void>((resolve, reject) => {
    if (typeof window !== 'undefined' && window.Live2DCubismCore) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = cubismCoreUrl();
    script.async = true;
    script.onload = () => {
      if (window.Live2DCubismCore) resolve();
      else reject(new Error('Live2DCubismCore failed to initialise'));
    };
    script.onerror = () => reject(new Error('Live2DCubismCore script failed to load'));
    document.head.appendChild(script);
  });
  corePromise.catch(() => { corePromise = null; });
  return corePromise;
}

export function loadShootPanelRuntime(): Promise<ShootPanelRuntime> {
  if (runtimePromise) return runtimePromise;
  runtimePromise = (async () => {
    await ensureCubismCore();
    const PIXI = await import('pixi.js');
    const live2d = await import('pixi-live2d-display/cubism4');
    live2d.Live2DModel.registerTicker(PIXI.Ticker);
    return {
      PIXI,
      Live2DModel: live2d.Live2DModel,
      MotionPriority: live2d.MotionPriority,
      SoundManager: live2d.SoundManager,
    };
  })();
  runtimePromise.catch(() => { runtimePromise = null; });
  return runtimePromise;
}
