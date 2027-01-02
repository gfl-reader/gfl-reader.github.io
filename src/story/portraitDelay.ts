/**
 * Native per-portrait `<Delay>` / AVGEffectType.PicDelay (30) staging.
 *
 * Evidence (installed Steam EN build, GameAssembly.dll + IL2CPP v24 dump,
 * `.scratch/avg-reverse/work/ann_DecodeLine_full.txt`, `ann_1a49d60.txt`,
 * `ann_1a3b900.txt`, `bg_move_coroutine.txt`, and the disassembly of
 * `AVGController.<CoroutineUpdatePic>d__72.MoveNext`, predicate b__71_0,
 * `InstantiateNewAVGPicController` and `InstantiatePicController`):
 * - `AVGController.DecodeLine` parses each raw picture-prefix segment
 *   separately. `<Delay>` (case-sensitive) creates one
 *   AVGEffect{type=30 (PicDelay)} whose ctor default delayTime is 0 and appends
 *   it to that portrait's `PicInfo.listEffect` (+0x40). When `</Delay>` is
 *   present, `Convert.ToSingle(Between(segment, "<Delay>", "</Delay>"))`
 *   stores the body in `AVGEffect.delayTime` (+0x18) in seconds. A bare
 *   `<Delay>` therefore still creates the effect, with delayTime 0.
 * - `AVGController.CanUpdatePic` (RVA 0x1A3B900) is called only for a
 *   portrait that already has a live `AVGPicController`. It runs
 *   `picInfo.listEffect.Find(e => e.type == 30)` (predicate b__71_0, RVA
 *   0x1A4EF90). With no PicDelay it calls `AVGPicController.UpdatePic`
 *   immediately. With PicDelay it starts
 *   `CoroutineUpdatePic(effect.delayTime, pic, picInfo)`, removes the effect
 *   from the list, and returns without updating the portrait.
 * - `<CoroutineUpdatePic>d__72.MoveNext` (RVA 0x1A4E650) yields
 *   `new WaitForSecondsRealtime(delayTime)` (unscaled wall-clock time), then
 *   calls `pic.UpdatePic(picInfo)`. That method (RVA 0x1DF5450) performs the
 *   whole update: it instantiates/reparents the visual prefab, swaps the
 *   sprite asset, applies position/scale and finally calls
 *   `SetPicActEffect` (focus/defocus or portrait judder). So the old sprite
 *   stays visible with its old tint/focus state for the whole delay; the
 *   change is atomic when the wait elapses, not a delayed appearance of an
 *   already-swapped portrait.
 * - Newly entering portraits do NOT use CanUpdatePic. `PicInfoDistribution`
 *   routes an unseen portrait to `InstantiateNewAVGPicController` (RVA
 *   0x1A46750) or `InstantiatePicController` (RVA 0x1A46980), and both call
 *   `UpdatePic` directly. A `<Delay>` on a portrait's first appearance is
 *   therefore ignored by the native runtime. This matters for raw
 *   `memoir/89_4.txt:2` (`IDW(0)<Delay>1</Delay>` on an empty stage), whose
 *   first appearance is immediate. A bare/zero PicDelay on an existing
 *   portrait starts the coroutine but `WaitForSecondsRealtime(0)` resumes on
 *   the next frame, so the reader treats it as immediate.
 *
 * The EN/CN transpiler mirrors keep only the token `delay` and drop the raw
 * body. `src/data/portrait-delay-cues.json` (recovered from the raw scripts)
 * and `src/data/cn-portrait-delay-cues.json` (structural CN alignment)
 * re-attach positive seconds as `delay=<seconds>` in `applySpriteScaleOverrides`
 * / `applySpriteScaleOverridesCn`; `parseSpriteEffects` then emits the
 * `delay-seconds-<n>` marker beside `delay` for this module to decode.
 *
 * Pure data/math plus a side-effect-free transition plan: no DOM, timers,
 * or asset I/O. StoryTeller owns the actual timers and cleanup.
 */

import { portraitEffectMotionScale } from './portraitEffects';

/** Same owner-key rule as portraitTransitionKey (spritePresentation.ts). */
import {
  portraitTransitionKey as portraitDelayKey, portraitTransitionKeys,
} from './spritePresentation';

/** Valid CSS-class-safe `sprite.effects` marker prefix. */
export const PORTRAIT_DELAY_SECONDS_PREFIX = 'delay-seconds-';
const DELAY_SECONDS_MARKER = /^delay-seconds-(\d+(?:\.\d+)?)$/;

export interface PortraitDelayEffect {
  /** Native AVGEffect.delayTime seconds; 0 for a bare `<Delay>`. */
  delaySeconds: number;
  /** Native delay in milliseconds before reader animationSpeed scaling. */
  nativeDelayMs: number;
}

/** Example: raw `<Delay>0.5</Delay>` -> compiled `delay=0.5` -> marker. */
export function portraitDelayMarker(seconds: number): string {
  return `${PORTRAIT_DELAY_SECONDS_PREFIX}${seconds}`;
}

/**
 * Decode one sprite's parsed effect names into its native PicDelay effect.
 * A plain `delay` is the bare tag (present effect, zero delay). The marker
 * must immediately follow its `delay` token, matching parseSpriteEffects.
 */
export function parsePortraitDelay(
  effects: readonly string[] | undefined,
): PortraitDelayEffect | null {
  let hasDelay = false;
  let delaySeconds = 0;
  let followsDelay = false;
  (effects ?? []).forEach((effect) => {
    if (effect === 'delay') {
      hasDelay = true;
      followsDelay = true;
      return;
    }
    const marker = DELAY_SECONDS_MARKER.exec(effect);
    if (marker) {
      const value = Number(marker[1]);
      if (followsDelay && Number.isFinite(value) && value > 0) {
        delaySeconds = value;
      }
    }
    followsDelay = false;
  });
  if (!hasDelay) return null;
  return { delaySeconds, nativeDelayMs: delaySeconds * 1000 };
}

export interface PortraitDelayMotionOptions {
  /** Reader preference: portrait animation enabled (default true). */
  animatePortraits?: boolean;
  /** Reader preference: reduce motion. */
  reduceMotion?: boolean;
  /** Reader percentage, 100 = native seconds (matches settings.animationSpeed). */
  animationSpeed?: number;
}

/**
 * Wall-clock hold for one native PicDelay under reader presentation settings.
 * Native WaitForSecondsRealtime bypasses Unity timeScale; the reader's own
 * animationSpeed percentage nevertheless scales portrait presentation time
 * (see portraitEffectMotionScale). Disabling portrait animation, reduced
 * motion, zero/invalid speed or non-positive delays collapse the hold to 0 so
 * the portrait update is applied immediately and never left stale.
 */
export function portraitDelayWallDurationMs(
  nativeDelayMs: number,
  options: PortraitDelayMotionOptions = {},
): number {
  if (!Number.isFinite(nativeDelayMs) || !(nativeDelayMs > 0)) return 0;
  const scale = portraitEffectMotionScale(options);
  if (!(scale > 0)) return 0;
  return nativeDelayMs * scale;
}

export interface PortraitDelaySprite {
  id?: string;
  effects?: readonly string[];
}

export interface PortraitDelayPending<T extends PortraitDelaySprite> {
  /** Stable portrait key (character owner, like the transition-group key). */
  key: string;
  /** Index in the presented array where the old sprite is still shown. */
  index: number;
  /** Currently visible old sprite, kept until the delay elapses. */
  from: T;
  /** New sprite/token state applied when the delay elapses. */
  to: T;
  /** Wall-clock hold under the supplied reader settings. */
  delayMs: number;
}

export interface PortraitDelayPlan<T extends PortraitDelaySprite> {
  /** Sprites to render immediately: new state except for held updates. */
  shown: T[];
  /** Existing portraits whose update is held behind a PicDelay. */
  pending: PortraitDelayPending<T>[];
}
export { portraitDelayKey };

/**
 * Plan one line's native PicInfoDistribution/CanUpdatePic outcome.
 *
 * `shownBefore` is the currently presented portrait list and `incoming` is
 * the complete target list for the new line. For each incoming portrait:
 * - no matching currently shown controller -> new portrait: `UpdatePic` runs
 *   immediately, even if the token carries `delay` (native new-controller
 *   path never checks PicDelay);
 * - matching existing controller + positive effective delay -> keep the old
 *   sprite at its incoming position and report a pending update;
 * - otherwise -> update immediately.
 * Portraits absent from `incoming` leave immediately. The returned plan is a
 * fresh array; callers own timers and must re-plan from the presented state
 * on the next line so stale delays can never leave a portrait hidden/stuck.
 */
export function planPortraitDelayUpdate<T extends PortraitDelaySprite>(
  shownBefore: readonly T[],
  incoming: readonly T[],
  options: PortraitDelayMotionOptions = {},
): PortraitDelayPlan<T> {
  const available = new Map<string, number[]>();
  const shownKeys = portraitTransitionKeys(shownBefore);
  shownBefore.forEach((sprite, index) => {
    const key = shownKeys[index];
    const list = available.get(key);
    if (list) list.push(index);
    else available.set(key, [index]);
  });
  const pending: PortraitDelayPending<T>[] = [];
  const incomingKeys = portraitTransitionKeys(incoming);
  const shown = incoming.map((sprite, index) => {
    const key = incomingKeys[index];
    const candidates = available.get(key);
    let previousIndex: number | undefined;
    if (candidates) {
      while (candidates.length > 0) {
        const candidate = candidates.shift()!;
        if (candidate >= 0 && candidate < shownBefore.length) {
          previousIndex = candidate;
          break;
        }
      }
    }
    if (previousIndex === undefined) {
      return sprite;
    }
    const effect = parsePortraitDelay(sprite.effects);
    const delayMs = effect
      ? portraitDelayWallDurationMs(effect.nativeDelayMs, options)
      : 0;
    if (delayMs > 0) {
      pending.push({
        key,
        index,
        from: shownBefore[previousIndex],
        to: sprite,
        delayMs,
      });
      return shownBefore[previousIndex];
    }
    return sprite;
  });
  return { shown, pending };
}

/**
 * Keep held PicDelay portraits on their old comm framing while every other
 * slot takes the incoming line's framing state.
 */
export function reconcilePresentedFramedKeys(
  targetFramedKeys: ReadonlySet<string>,
  previousPresentedFramedKeys: ReadonlySet<string>,
  pendingKeys: Iterable<string>,
): Set<string> {
  const next = new Set(targetFramedKeys);
  Array.from(pendingKeys).forEach((key) => {
    if (previousPresentedFramedKeys.has(key)) next.add(key);
    else next.delete(key);
  });
  return next;
}
