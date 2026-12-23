# Native AVG reader parity ledger

Research artifacts from the installed Steam client live under `.scratch/avg-*`
(ignored; not runtime assets). Runtime recreations use CSS/SVG/code and the
reader's existing mirrored sprite files.

## Implemented in the reader

- Native portrait sizing from all 911 DialoguePicHolder prefabs:
  `src/data/portrait-prefabs.json`, resolved by mirrored image path. Uses root
  or sparse picture-name orderScale; scripted Scale multiplies root default.
- Native stage geometry: 2048×1152 logical canvas scaled by
  `min(W/2048, H/1152)`; slots L x=-271, R x=371, M x=0, vertical base -320
  logical units, with authored prefab pivot (center or top) applied. Script Position offsets are
  restored in `src/data/sprite-position-overrides.json` (Taunt Fairy 0,250).
- Native mute: RGB×0.4 neutral multiply, linear 266.667ms; refocus adds
  233.333ms delay. Not grayscale. Configurable via settings
  `animatePortraits` / `animationSpeed`.
- Top toolbar: native 58×58 LOG/AUTO geometry, dark translucent fill, gray
  outline, condensed uppercase bottom-right labels, recreated SVG icons.
  Additional reader controls remain after the native pair.
- Timeline button: native SKIP-style chamfered translucent treatment, retaining
  Timeline icon, label and position.
- Dialogue panel: responsive 120vmin wide, native notch polygon, translucent
  dark fill with additive 6.2px dot grid, translucent #ffb200 accent, native
  name/body sizes and 32px body leading, diagonal outline, recreated meter.
  Remains draggable/resizable through existing controls.
- Home reading-order cards: native-style cut lower-left corner, orange top
  strip, dark artwork scrim, condensed flow `CH.` + large light chapter number
  + heavy uppercase title; non-chapter cards share treatment.
- Animation configuration: `animateTextbox`, `animatePortraits`,
  `animationSpeed` (25–300%) exist in settings and CSS variables.

## Recovered but not yet fully ported

- Native transition clips decoded (`avg-reverse` report): DialogueBoxIn /
  Disappear cubic height/position/alpha and Word reveal; portrait enter/exit
  slide ±79 logical units + alpha over 233ms linear; auto PicShake 8-frame
  OutQuad sequence; background movement/shake and masks.
- Chapter-specific effects: 103 FG prefabs, 117 ParticleSystems, 60 Animators;
  88 common_effect codes referenced by mirrored stories, 87 mapped to shipped
  prefabs. Data in `.scratch/avg-reverse/` and `.scratch/avg-ui-assets/`.
- Comm-box/glitch inset, reminiscence color grading, white/red flashes, eye
  open/blink, all remaining script effect tags, full portrait enter/exit and
  dialogue squash/fade transitions.
- Native bitmap fonts/material exactness; current recreation is measured
  responsive CSS, not pixel-certified across a full chapter yet.
- Decoded native `DialogueBorder 1` texture/9-slice/metrics and exact
  DialogueBoxIn/Disappear curves are in `.scratch/avg-ui/SPEC.md` and
  `.scratch/avg-reverse/`. The CSS now uses native translucent body/tint
  values and measured typography, but the DialogueBorder artwork must still
  be faithfully recreated as SVG/CSS and the transition curves wired.
- Space/hold-to-skip currently advances/skips typewriter; bypassing every slow
  presentation transition still needs wiring to the new settings.

Default-settings screenshots are **not yet certified pixel-identical**.
The goal remains open until a complete chapter traversal matches native frames
and this ledger records every recovered effect as implemented and tested.
