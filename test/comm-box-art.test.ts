import { readFileSync } from 'node:fs';

import { assert, test } from 'vitest';

const readAsset = (name: string) => readFileSync(
  new URL(`../src/assets/comm/${name}`, import.meta.url),
  'utf8',
);
const component = readFileSync(
  new URL('../src/components/media/CommBoxArt.vue', import.meta.url),
  'utf8',
);

test('whole white box and whole orange box are separate full-frame vector layers', () => {
  const white = readAsset('LayerBord_Audio.svg');
  const orange = readAsset('LayerBord_Graphic.svg');
  [white, orange].forEach((svg) => {
    assert.include(svg, 'width="256" height="208"');
    assert.notInclude(svg, '<image');
    assert.notInclude(svg, 'data:image');
    assert.notInclude(svg, '<filter');
  });
  // AUDIO bar spans the inner rim (x8..219) and is thinner than before.
  assert.include(white, '<rect x="8" y="187" width="212" height="12.5" fill="#e1e1e1"/>');
  // The inner box around the dark media panel is part of the white layer
  // and uses the same white as the outer audio brackets.
  assert.include(white, '<rect x="8" y="37.2" width="211" height="162.2" fill="none" stroke="#ffffff" stroke-width="1.6"/>');
  assert.notInclude(white, '#c9d0d3');
  assert.notInclude(white, '#fff7e7');
  assert.notInclude(white, '#ffd900');
  assert.notInclude(white, 'opacity');
  // Orange layer owns every yellow element and nothing white/teal.
  assert.notInclude(orange, '#ffffff');
  assert.notInclude(orange, '#0c3644');
  // The wide orange bar stays inside the inner frame (right edge x243).
  // The wide orange bar's bottom edge (166) meets the inner frame lines.
  assert.include(orange, 'x="42" y="151.5" width="201" height="14.5"');
  // The left inner orange line starts flush with the top line (x42).
  assert.include(orange, 'x="42" y="13.5" width="1.7" height="152.5"');
  assert.notInclude(orange, 'x="42.35"');
  assert.include(orange, 'x="241.63" y="13.5" width="1.45" height="152.5"');
});

test('outer L brackets keep their fused split tips; matching prong overlays animate them', () => {
  const white = readAsset('LayerBord_Audio.svg');
  const orange = readAsset('LayerBord_Graphic.svg');
  // The static SVGs keep the original fused stepped forks so the moving prong
  // overlays copy and extend those exact lines (same thickness, same edges).
  [
    // top-left
    '<path d="M28 0H89V2H91V4H32V63H30V61H28Z"/>',
    // top-right
    '<path d="M195.8 0H256V61H254V63H252V4H193.8V2H195.8Z"/>',
    // bottom-left
    '<path d="M29 118H31V116H33V173.2H91V175.2H89V177.2H29Z"/>',
    // bottom-right
    '<path d="M252 116H254V118H256V177.2H194.8V175.2H192.8V173.2H252Z"/>',
  ].forEach((line) => assert.include(orange, line));
  [
    // top-left
    '<path d="M0 29H60.4V31H62.4V33H4V90.6H2V88.6H0Z"/>',
    // top-right
    '<path d="M166.8 29H227.4V88.6H225.4V90.6H223.4V33H164.8V31H166.8Z"/>',
    // bottom-left
    '<path d="M0 147H2V145H4V204H62.4V206H60.4V208H0Z"/>',
    // bottom-right
    '<path d="M223.4 145H225.4V147H227.4V208H166.8V206H164.8V204H223.4Z"/>',
  ].forEach((line) => assert.include(white, line));
  assert.equal(orange.match(/<path /g)?.length, 4);
  assert.equal(white.match(/<path /g)?.length, 4);
  assert.include(component, 'class="comm-tips"');
  assert.include(component, 'audioBracketFixedTips');
  assert.include(component, 'audioBracketBandTips');
  assert.include(component, 'graphicBracketTips');
  assert.include(component, 'animation-name: comm-tip-line-a, comm-tip-line-b;');
  assert.include(component, '@keyframes comm-tip-line-a {');
  assert.include(component, '@keyframes comm-tip-line-b {');
  assert.include(component, '.comm-tip-motion-off .comm-tip {\n  animation: none;\n}');
});

test('labels are a separate layer with one font, size, tracking and weight', () => {
  const labels = readAsset('LayerBord_Labels.svg');
  assert.include(labels, 'width="256" height="208"');
  assert.notInclude(labels, '<text');
  assert.notInclude(labels, '<image');
  assert.equal(labels.match(/<path /g)?.length, 4);
  // One weight for all four labels: no per-label scale or stroke differences.
  assert.equal(labels.match(/fill="#111"/g)?.length, 4);
  assert.notInclude(labels, 'stroke');
  assert.notInclude(labels, 'transform=');
  // Labels are not baked into the frame artwork any more.
  assert.notInclude(readAsset('LayerBord_Graphic.svg'), '<path transform=');
  assert.notInclude(readAsset('LayerBord_Audio.svg'), '<path transform=');
  // The layer is mounted above the frame and uses the same 9-slice.
  assert.include(component, 'LayerBord_Labels.svg?raw');
  assert.include(component, '\'--comm-labels\': LABEL_ART_URL,');
  assert.isAbove(component.indexOf('class="comm-labels"'), component.indexOf('class="comm-pattern"'));
  const labelsRule = component.slice(
    component.indexOf('.comm-labels {'),
    component.indexOf('@keyframes comm-show'),
  );
  assert.include(labelsRule, 'border-image-source: var(--comm-labels);');
  assert.include(labelsRule, 'border-image-slice: 70.8571 84.5714 100.5714 129.5238;');
});

test('portrait sits above white box and below tinted video layer and orange box', () => {
  const white = component.indexOf('class="comm-white"');
  const mask = component.indexOf('class="comm-mask"');
  const backdrop = component.indexOf('class="comm-backdrop"');
  const orange = component.indexOf('class="comm-back"');
  const pattern = component.indexOf('class="comm-pattern"');
  assert.isAbove(mask, white);
  assert.isAbove(backdrop, mask);
  assert.isAbove(orange, backdrop);
  assert.isAbove(pattern, orange);
  assert.include(component, '--comm-audio');
  assert.include(component, 'LayerBord_Graphic.svg?raw');
  const backdropRule = component.slice(
    component.indexOf('.comm-backdrop {'),
    component.indexOf('.comm-mask {'),
  );
  assert.include(backdropRule, 'background: rgba(11, 50, 60, 0.9);');
  assert.notInclude(backdropRule, 'mix-blend-mode');
  assert.include(backdropRule, 'inset: 0;');
  // The inner AUDIO-layer tint is part of the rendered stack again.
  assert.include(component, 'class="comm-audio-tint"');
  assert.include(component, 'background: rgba(0, 0, 0, 0.34);');
  const backRule = component.slice(
    component.indexOf('.comm-back {'),
    component.indexOf('.comm-backdrop {'),
  );
  assert.include(backRule, 'filter: drop-shadow(');
  // No duplicated shader grade: hue is supplied by the layer stack.
});

test('WebGL scan and glitch port the native UGUITexEffect equations', () => {
  assert.include(component, 'uniform sampler2D u_scanTex;');
  assert.include(component, 'uniform sampler2D u_lineTex;');
  assert.include(component, 'uniform vec4 u_offR;');
  assert.include(component, 'float timeX = u_time / 20.0;');
  assert.include(component, 'uv.y * u_scanDistance + u_scanSpeed * timeX');
  assert.include(component, 'vec2 qD = uv + scan.rr * u_scanDisturb;');
  assert.include(component, 'float scanBand = max(scan.r, max(scan.g, scan.b));');
  assert.include(component, 'scanBand * u_scanColor.a * 1.5');
  assert.include(component, 'float rowParity = fract(row * 0.5);');
  assert.include(component, 'u_moveX * 0.02');
  assert.include(component, 'lineAmt * shifted.a');
  assert.include(component, 'vec4 splitBase = vec4(\n    sampleR.r,\n    sampleG.g,\n    sampleB.b,');
  assert.include(component, 'texture2D(u_lineTex, lineUV).r - 0.1');
  assert.include(component, 'float coverage = max(splitBase.a, shifted.a);');
  assert.include(component, 'result += u_scanColor * 0.2 * coverage;');
  assert.include(component, 'result = max(result, scanAdd);');
  assert.include(component, 'result *= u_vertexColor;');
  assert.include(component, 'gl_FragColor = vec4(result.rgb * result.a, result.a);');
  assert.notInclude(component, 'GLITCH_RGB_GAIN');
  assert.notInclude(component, 'u_scanFocus');
  assert.notInclude(component, 'u_stripePos');
  assert.notInclude(component, 'u_frameSeed');
  assert.notInclude(component, 'scanGapLeft');
  // The reader recreates the scan atlas as vector rows instead of bundling
  // the original Texture2D.
  const scan = readAsset('scan.svg');
  assert.include(scan, 'width="128" height="128"');
  assert.include(scan, 'fill="#d6d6d6"');
  assert.include(scan, '<rect x="0" y="5" width="128" height="1" fill="#d6d6d6"/>');
  assert.include(scan, '<rect x="0" y="98" width="128" height="1" fill="#d6d6d6"/>');
  assert.notInclude(scan, '#343434');
  assert.notInclude(scan, '#9c9c9c');
});

test('canvas backing never magnifies the source texture', () => {
  assert.include(component, 'const sourceSide = Math.max(state.sourceWidth, state.sourceHeight);');
  assert.include(component, 'const backingLimit = Math.min(MAX_CANVAS_SIDE, sourceSide);');
  assert.include(component, 'renderScale = backingLimit / largestCssSide;');
});

test('dot tile uses the measured lattice and native blue alpha', () => {
  const top = readAsset('LayerBord_Top.svg');
  // One seamless 2x3 period tile instead of a sliced 75x79 texture.
  assert.include(top, 'width="15.4" height="23.55"');
  assert.include(top, 'fill-opacity=".26"');
  assert.notInclude(top, 'fill="#ffd800"');
  assert.include(component, 'background-color: rgba(150, 184, 255, 0.102);');
  assert.include(component, 'background-size: calc(var(--cu) * 20.2125) calc(var(--cu) * 30.90625);');
  assert.include(component, 'background: #ffd800;');
});

test('comm card slides between slots and suppresses scanlines when unfocused', () => {
  const cardRule = component.slice(
    component.indexOf('.comm-card {'),
    component.indexOf('.sprite.comm-box.sprite-enter-active .comm-card {'),
  );
  assert.include(cardRule, 'transform var(--comm-move-duration, 233.333ms) linear');
  assert.include(cardRule, 'height var(--comm-height-duration, 66.667ms) linear;');
  const rootRule = component.slice(
    component.indexOf('.sprite.comm-box {'),
    component.indexOf('.sprite.comm-box.sprite-enter-active,'),
  );
  assert.include(rootRule, '--comm-fade-ease: linear;');
  assert.include(rootRule, 'transition: opacity var(--comm-move-duration, 233.333ms)');
  assert.include(rootRule, 'var(--comm-fade-ease);');
  assert.include(component, '.sprite.comm-box.sprite-leave-active {\n  transition: none;\n}');
  assert.include(component, '.sprite.comm-box.sprite-leave-to {\n  opacity: 1;\n}');
  assert.include(component, 'const durationScale = motionReduced.value ? 0 : 1;');
  assert.include(component, 'defineExpose({ skipCommCssMotion });');
  // Comm lifecycle/focus has its own variables instead of riding portrait motion.
  assert.include(component, "'--comm-move-duration':");
  assert.include(component, "'--comm-focus-duration':");
  assert.include(component, "'--comm-focus-delay':");
  assert.notInclude(component, 'var(--reader-portrait-move-duration');
  assert.notInclude(component, 'var(--reader-portrait-duration');
  // Dimming/focus uses the native Image vertex-colour multiply and linear
  // 266.667 ms tween with no undim delay (native show path never colorLerps).
  assert.include(component, 'gl.uniform4f(uniforms.u_vertexColor, tint, tint, tint, 1);');
  assert.include(component, 'const NEUTRAL_DIM_TINT = REMINISCENCE_PORTRAIT_COLORS.neutralFocused.bytes[0] / 255;');
  assert.include(component, 'delay: 0,');
  assert.include(component, 'duration: PORTRAIT_FOCUS_TWEEN.durationMs * enabled,');
  assert.include(component, '.comm-dimmed .comm-scanlines-fallback {\n  opacity: 0.16;\n}');
  // Node-switch veil holds incoming comm cards in their pre-entrance pose;
  // removing the veil class lets the normal opacity/slide/height transitions play.
  assert.include(component, '.story-background.node-sprites-reveal-pending .sprites .sprite.comm-box {\n  opacity: 0;\n}');
  assert.include(component, '.story-background.node-sprites-reveal-pending .sprites .sprite.comm-box .comm-card {');
  assert.include(component, 'height: calc(var(--cu) * 273);');
  assert.include(component, 'transform: translate(-50%, -50%)');
  assert.include(component, 'translateX(calc(var(--cu) * var(--comm-raw)))');
  assert.notInclude(component, 'translate: calc(');
});

test('glitch burst runs native ranges at the native 60 Hz frame cadence', () => {
  // PlayEffect samples 13-19 rendered frames (0.217-0.317 s at 60 Hz), not
  // the old 0.416-0.608 s wall-clock length that assumed a 31.25 fps game.
  assert.notInclude(component, 'COMM_GLITCH_PRESENTATION_SCALE');
  assert.notInclude(component, 'GLITCH_RGB_GAIN');
  assert.include(component, 'startedAt: performance.now(),');
  assert.include(component, 'durationSeconds: burst.frames / COMM_GLITCH_REFERENCE_FPS,');
  assert.include(component, 'const elapsedMs = Math.max(0, now - glitchBurst.startedAt);');
  assert.include(component, 'if (elapsedMs >= glitchBurst.durationSeconds * 1000) {');
  assert.include(component, 'const step = (elapsedMs / 1000) * COMM_GLITCH_REFERENCE_FPS;');
  assert.include(component, 'offsets = sampleCommGlitchFrame(glitchBurst.burst, step);');
  assert.include(component, 'idleGlitch = sampleCommIdleGlitch();');
  // No reader speed configuration scales the burst any more.
  assert.notInclude(component, 'scanSpeedScale');
  assert.notInclude(component, 'commEffect.value.speed');
  // Advancing must not cancel or fast-forward the comm entrance glitch.
  assert.notInclude(component, 'skipMotion');
  assert.notInclude(component, 'comm-skip-motion');
});

test('WebGL context creation is conservative and recovers from context loss', () => {
  // Low-latency / high-performance hints can break or drop WebGL canvases on
  // Chromium derivatives with software GL (e.g. Vivaldi on Linux).
  assert.notInclude(component, 'desynchronized');
  assert.notInclude(component, 'powerPreference');
  assert.include(component, "canvas.getContext('webgl', {");
  assert.include(component, "}) || canvas.getContext('webgl');");
  // Context loss must immediately show the <img> + CSS scanline fallback,
  // stop rAF against the dead context, and rebuild shader/textures on restore.
  assert.include(component, "canvas.addEventListener('webglcontextlost', handleContextLost);");
  assert.include(component, "canvas.addEventListener('webglcontextrestored', handleContextRestored);");
  assert.include(component, 'event.preventDefault();');
  assert.include(component, 'stopShaderMotion();\n  webglReady.value = false;');
  assert.include(component, 'const state = initGl(canvas);');
  assert.include(component, 'loadTexture(state);\n  loadLineTexture(state);\n  loadScanTexture(state);');
  // A rejected CORS texture upload must not leave a blank canvas mounted.
  assert.include(component, 'gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);\n    } catch {');
  // Re-measure once the v-show canvas is actually laid out.
  assert.include(component, 'watch(shaderVisible, (visible) => {\n  if (visible) nextTick(resizeCanvas);\n});');
  assert.include(component, 'new ResizeObserver(() => resizeCanvas())');
});

test('comm portrait geometry and texture swap atomically on expression changes', () => {
  // Normalization scale/offset/rotation are derived from the presented sprite,
  // not the incoming one, so the old portrait cannot be drawn under the new
  // expression's normalized box while the incoming image is still loading.
  assert.include(component, 'const presentedSprite = ref(props.sprite);');
  assert.include(component, "presentedSprite.value.image.classList.contains('failed')");
  assert.include(component, 'resolvePortraitPrefab(\n    presentedSprite.value.image.src,');
  assert.include(component, 'effectivePortraitScale(\n    presentedSprite.value.image.src,');
  assert.include(component, 'watch(() => props.sprite, () => {\n  loadTexture(glTexture);\n});');
  // Commit only after the image preload succeeds and (for WebGL) uploads.
  const load = component.slice(component.indexOf('function loadTexture('), component.indexOf('function loadLineTexture('));
  assert.include(load, 'presentedSprite.value = props.sprite;\n    if (state) markTextureReady(state);');
  assert.include(load, 'presentedSprite.value = incoming;');
});
