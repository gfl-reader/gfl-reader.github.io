# Native AVG reader parity ledger

Research artifacts from the installed Steam client live under `.scratch/avg-*`
(ignored; not runtime assets). Runtime recreations use CSS/SVG/code and the
reader's existing mirrored sprite files. Public repo pin stays
`2c5c602b5946deeeb98b020c7924ac319533cebbf9ed0c5b29831dd00c764b55`.

## Implemented and live-verified

- Native portrait sizing from all 911 DialoguePicHolder prefabs
  (`src/data/portrait-prefabs.json`), resolved by mirrored image path; orderScale
  and scripted Scale multiply the 1024 controller scale. Vertical placement is
  always stage-centered (donor pivot is not applied). Portrait enter/exit slides
  ±79 logical units while fading over 233.333ms linear (`portraitMotion.ts`).
- Native stage units are `min(W/2048,H/1152)`. Slots L x=-271, R x=371, M x=0,
  vertical base -320 units plus authored script Position; muted non-speakers use
  neutral multiply brightness .4 with native linear timings.
- Dialogue panel: transparent clipped `dialog-bg` fill rgba(16,12,13,.702) with
  additive dot grid; text paints above it at opacity 1. One continuous SVG
  mitered outline (3px measured at2560) replaces the earlier fading even-odd
  ring. Yellow accent starts at the bevel end and spans to the right edge.
  Responsive resizable textbox (horizontal pill + whole header drag), fit-to-box
  font scaling 30–180 size, line spacing 24–400, global hidden scrollbar.
- Dialogue hide/reveal WAAPI transition tables (`dialogTransition.ts`) driven by
  settings `animateTextbox`, `animatePortraits`, `reduceMotion`,
  `animationSpeed` 25–300%. Cross-fade timing verified live; the typewriter still
  starts at reveal rather than the native later content start.
- Top toolbar: smaller squares with fixed translucent fill, frost blur, no
  gradients, lighter condensed lower labels; timeline chamfer button retained.
  Home/reading-order cards and library rows restyled; next-chapter arrow is a
  solid color (no gradient).
- Communication boxes (`communicationBox.ts`, `CommBoxArt.vue`): fixed 587-unit
  9-slice vector frame/tile SVG (no runtime native PNG), mask-clipped portrait
  sized from native prefab scales, centered grow 273→825 on 30Hz samples,
  slide -79 units over233ms, collapse/fade hide; WebGL portrait scan stripe and
  RGB/line glitch burst on appearance with CSS fallback. Live verified centered
  geometry, show/hide animation and settled reference-size art. Shader math is a
  property-faithful reconstruction, not pixel-certified; type24 vibrate and
  reminiscence tint modes remain unimplemented.
- Prologue CG effects: exact script cue tags injected onto mirrored physical
  lines (`PROLOGUE_EFFECT_CUES`) drive Spark start (line20, 1.7s delay), stop
  (40), Scratch + grunge frame + pan on storycg5 (42), frame/Scratch stop and
  new Spark (54), Spark stop (66). `CgDirtyEffect.vue` renders procedural
  film-scratch plates, Spark embers, and the native `<边框>2` CGframe matte
  (black rounded rough border reproduced from measured depth/alpha statistics).
  Native `<平移>` is a six-second linear sweep of a 3540×2655 stretched
  duplicate from +745 to −745 stage units; the cropped mirrored CG5 art keeps
  native 3540-unit width and visible artwork height, centered at stage y576.
  Live verified matte, Scratch, pan transform and correct undistorted framing
  at 2320×1268; ember shape and Spark/Scratch pixel identity remain
  approximate and reduced-motion shows the static frame without pan.
- Native `<bg_move>`: 116 native-applied occurrences (one narrator-prefix tag is
  inert per native parser) injected into mirrored lines; rAF interpolation of
  pivot/sizeDelta with native linear timing and reduced-motion/speed handling.
  Live verified first move of -72-a-22. Resume mid-move does not yet restore
  motion state.
- Progress: jumping forward on a timeline marks prior timeline entries/parts
  read; Home from the final timeline bit marks the current bit read. Both live
  verified.

## Recovered / still missing

- Native `AVGCommunicationBox` full shader bytecode effects, type24 vibrate and
  reminiscence color mode, and exact vectorized frame/pattern pixel identity.
- Exact native byte-identical CGframe/Scratch textures and Spark shader output
  (current versions are statistical/vector procedural recreations).
- Prologue post-"…!" zoom-in ("running imitation"), next-background shake, and
  missing scripted SFX tags; other chapters' 88 common_effect codes, PicShake,
  open-eye/blink, flashes, masks and remaining particle systems.
- Typewriter content-start offset, Space hold-to-bypass every transition,
  exact bitmap font/material parity, and full-chapter screenshot certification.

Default-settings screenshots are **not certified pixel-identical**. The goal
remains open until exhaustive chapter playback matches native frames.
