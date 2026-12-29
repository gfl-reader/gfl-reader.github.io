/**
 * Native shoot-panel PostProcessing state, recovered from AVGShootPanelController
 * and AVGController (GameAssembly.dll) + PostProcessing/2024WinterAVG.asset.
 *
 * Game-code lifecycle:
 * - AVGShootPanelController.Init (0x1DFA180): if Camera.main already has a
 *   PostProcessingBehaviour (left on the camera by an earlier ShootPanel), it
 *   enables that component. The profile field is retained on the component.
 * - AVGShootPanelController.CheckShowShootEffect (0x1DF9520) on the first shot:
 *   * gunShootMotion "203": AddComponent<PostProcessingBehaviour>() on
 *     Camera.main, instantiate PostProcessing/2024WinterAVG.asset and assign it
 *     to the profile field (0x18); also enables the shoot-effect sprite.
 *   * gunShootMotion "202": AVGController.DestroyPostProcessEffect(
 *     delayDestroyPostProcessEffect) -> delayed 0.8 s (prefab override) call to
 *     DestroyPostProcessEffect(), which destroys the component on Camera.main.
 *   * any other value: no change.
 * - AVGShootPanelController.CompleteDestory (0x1DF9740): disables the
 *   PostProcessingBehaviour component on Camera.main (the component stays on
 *   the camera, disabled) before deactivating the panel.
 * - AVGController.OpenOldEffect/CloseOldEffect is the unrelated OldFilmEffect;
 *   <CloseOldEffect> on raw lines 53/69 closes that effect, not this one.
 *
 * Recovered 2024WinterAVG profile (runtime-assets/pp/2024WinterAVG.json):
 * enabled: bloom (intensity 3, threshold .95, softKnee .2, radius 1.2),
 * color grading (Neutral tonemapper, contrast 1.8, saturation 1, channel mixer
 * 0.5/0.5/0.5), chromatic aberration 0.7, grain (colored, 0.75, size .85,
 * luminance contribution .85), vignette (classic black, center .5/.5,
 * intensity .3, smoothness 1, roundness 1, opacity 1).
 */

let componentExists = false;
let componentEnabled = false;

/** AVGController.DestroyPostProcessEffect / story reset. */
export function resetShootPanelPostProcess(): void {
  componentExists = false;
  componentEnabled = false;
}

/** AVGShootPanelController.Init: enable an existing PostProcessingBehaviour. */
export function initShootPanelPostProcess(): boolean {
  if (componentExists) {
    componentEnabled = true;
  }
  return componentExists && componentEnabled;
}

/** CheckShowShootEffect("203"): AddComponent + assign 2024WinterAVG profile. */
export function addShootPanelPostProcess203(): void {
  componentExists = true;
  componentEnabled = true;
}

/** AVGController.DestroyPostProcessEffect(): destroys the component. */
export function destroyShootPanelPostProcess(): void {
  componentExists = false;
  componentEnabled = false;
}

/** CompleteDestory: component is disabled on Camera.main but kept for re-init. */
export function disableShootPanelPostProcessOnComplete(): void {
  componentEnabled = false;
}

export function isShootPanelPostProcessActive(): boolean {
  return componentExists && componentEnabled;
}

export function shootPanelPostProcessComponentExists(): boolean {
  return componentExists;
}
