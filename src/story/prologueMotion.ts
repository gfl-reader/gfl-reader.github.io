import {
  NATIVE_CLIPS,
  quaternionZDegrees,
  sampleNativeClip,
  type NativeClipName,
} from './prologueEffects';

export interface PrologueClipRequest {
  name: NativeClipName;
  speed: number;
  revision: number;
}

export interface PrologueClipFrame {
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  positionX: number;
  positionY: number;
  backgroundShade: number;
  blackMaskAlpha: number;
  blackPointX: number | null;
  done: boolean;
}

/**
 * Sample a native AVGEffectController background Transform clip for CSS.
 * Native stage translations are in design units and +Y is upward in Unity.
 */
export function samplePrologueClip(
  name: NativeClipName,
  elapsedMs: number,
  effectSpeed = 1,
  animationSpeed = 100,
): PrologueClipFrame {
  const nativeSpeed = effectSpeed > 0 ? effectSpeed : 1;
  const wallDurationMs = (NATIVE_CLIPS[name].duration / nativeSpeed)
    * 1000 * (100 / animationSpeed);
  const wall = Math.max(0, elapsedMs);
  const progress = wallDurationMs > 0 ? Math.min(1, wall / wallDurationMs) : 1;
  const t = progress * NATIVE_CLIPS[name].duration;
  const values = sampleNativeClip(name, t);
  const z = values['backGroundController.localRotation.z'];
  const w = values['backGroundController.localRotation.w'];
  return {
    scaleX: values['backGroundController.localScale.x'] ?? 1,
    scaleY: values['backGroundController.localScale.y'] ?? 1,
    rotationDeg: z !== undefined && w !== undefined ? quaternionZDegrees(z, w) : 0,
    positionX: values['backGroundController.anchoredPosition.x'] ?? 0,
    positionY: values['backGroundController.anchoredPosition.y'] ?? 0,
    backgroundShade: values['backGroundController.m_Color.r'] ?? 1,
    blackMaskAlpha: values['BlackMask.m_Color.a'] ?? 0,
    blackPointX: values['BlackPointController.anchoredPosition.x'] ?? null,
    done: wall >= wallDurationMs,
  };
}
