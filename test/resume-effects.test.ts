import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const teller = read('../src/components/viewer/StoryTeller.vue');
const progress = read('../src/story/progress.ts');

describe('resume restores active presentation and audio state', () => {
  it('saves active effects, background pose, current-line UI and SFX with the snapshot', () => {
    expect(progress).toContain('effects?: SavedAudioEffect[];');
    expect(progress).toContain('videoBus?: boolean;');
    expect(progress).toContain('cgSpark?: boolean;');
    expect(progress).toContain('cgScratch?: boolean;');
    expect(progress).toContain('cgFrame?: boolean;');
    expect(progress).toContain('cgPan?: boolean;');
    expect(progress).toContain('hitSeaCat?: boolean;');
    expect(progress).toContain('commonFx?: string[];');
    expect(progress).toContain('backgroundRect?: BackgroundRectState;');
    expect(progress).toContain('narratorMode?: boolean;');
    expect(progress).toContain('hideDialogue?: boolean;');
    expect(progress).toContain('dialogueTip?: string;');
    expect(progress).toContain('nativeInputBox?: NativeInputBoxCue | null;');
    expect(progress).toContain('nativeShootPanel?: NativeShootPanelCue | null;');
    const make = teller.slice(
      teller.indexOf('function makeSnapshot()'),
      teller.indexOf('function waitForVideo()'),
    );
    expect(make).toContain('Array.from(playingEffects.entries())');
    expect(make).toContain('effects,');
    expect(make).toContain('cgSpark: cgSpark.value');
    expect(make).toContain('cgScratch: cgScratch.value');
    expect(make).toContain('cgFrame: cgFrame.value');
    expect(make).toContain('cgPan: cgPan.value');
    expect(make).toContain('hitSeaCat: hitSeaCat.value');
    expect(make).toContain('commonFx: [...commonFxCodes.value]');
    expect(make).toContain('backgroundRect: { ...backgroundRect.value }');
    expect(make).toContain('narratorMode: narratorMode.value');
    expect(make).toContain('hideDialogue: hideDialogueBox.value');
    expect(make).toContain('nativeInputBox: { ...nativeInputBox.value }');
    expect(make).toContain('nativeShootPanel: { ...nativeShootPanel.value }');
  });

  it('reapplies every saved effect, UI state, BGM state and SE voice on resume', () => {
    const apply = teller.slice(
      teller.indexOf('function applySnapshot('),
      teller.indexOf('function startOver()'),
    );
    expect(apply).toContain('stopEffectAudio();');
    expect(apply).toContain('narratorMode.value = snapshot.narratorMode === true;');
    expect(apply).toContain('hideDialogueBox.value = snapshot.hideDialogue === true;');
    expect(apply).toContain('nativeDialogueTip.value = snapshot.dialogueTip ?? \'\';');
    expect(apply).toContain('nativeInputBox.value = snapshot.nativeInputBox ?? null;');
    expect(apply).toContain('nativeShootPanel.value = snapshot.nativeShootPanel ?? null;');
    expect(apply).toContain('backgroundRect.value = { ...snapshot.backgroundRect };');
    expect(apply).toContain('backgroundController.value = {');
    expect(apply).toContain('cgSpark.value = snapshot.cgSpark === true;');
    expect(apply).toContain('cgScratch.value = snapshot.cgScratch === true;');
    expect(apply).toContain('cgFrame.value = snapshot.cgFrame === true;');
    expect(apply).toContain('cgPan.value = snapshot.cgPan === true;');
    expect(apply).toContain('hitSeaCat.value = snapshot.hitSeaCat === true;');
    expect(apply).toContain('commonFxCodes.value = [...(snapshot.commonFx ?? [])];');
    expect(apply).toContain('(snapshot.effects ?? []).forEach((effect) => {');
    expect(apply).toContain('playAudio(effect.src, {');
    expect(apply).toContain("effect.videoBus ? { bus: 'video' as const } : {}");
    expect(apply).toContain('backgroundMusic?.pause();');
    expect(apply).toContain("lastBGM = '';");
  });

  it('applies live master and bus volume changes to BGM, SE and Video voices', () => {
    expect(teller).toContain('  () => settings.pvVolume,');
    expect(teller).toContain('backgroundMusic.volume = currentBackgroundVolume();');
    expect(teller).toContain('applyBackgroundVolume();');
    expect(teller).toContain('const video = effectivePvVolume();');
    expect(teller).toContain('oldEdSongElement.volume = video;');
    expect(teller).toContain('const sfx = effectiveSfxVolume();');
    expect(teller).toContain('audio.volume = voice.videoBus ? video : sfx;');
    expect(teller).toContain('sePlayer.volume = videoBus ? effectivePvVolume() : effectiveSfxVolume();');
    // Credits songs played through the BGM audio element follow the Video bus.
    expect(teller).toContain('function backgroundUsesVideoVolume(): boolean {');
    expect(teller).toContain('return backgroundUsesVideoVolume() ? effectivePvVolume() : effectiveBgmVolume();');
    expect(teller).toContain('credits.credits.bgm === lastBGM');
    expect(teller).toContain('getNativeOldEd(oldEdSongId.value).song.toLowerCase()');
    expect(teller).toContain('slowShockSongStartedAt.value !== null && isSlowShockSongPath(lastBGM)');
    // Cut-in / video AudioTrigger SFX route to the Video bus.
    expect(teller).toContain("{ bus: 'video' }),");
    expect(teller).toContain("trigger.pvHandled ? { bus: 'video' as const } : {}");
    const shoot = read('../src/components/viewer/NativeShootPanel.vue');
    expect(shoot).toContain('audio.volume = effectiveSfxVolume();');
    expect(shoot).toContain('audios[i].volume = clamped;');
    const media = read('../src/components/media/MediaItem.vue');
    expect(media).toContain('player.value.volume = effectiveSfxVolume();');
    expect(media).toContain('watch([() => settings.volume, () => settings.sfxVolume], () => {');
    const video = read('../src/components/viewer/StoryVideoLayer.vue');
    expect(video).toContain('if (videoEl.value) videoEl.value.volume = effectivePvVolume();');
    expect(video).toContain('postPlayerCommand(\'setVolume\', [volume]);');
    expect(video).toContain('watch([() => settings.volume, () => settings.pvVolume], () => {');
    expect(video).toContain(':value="Math.round(settings.pvVolume * 100)"');
    // Active fades and muted-autoplay fallback must still obey live sliders.
    expect(teller).toContain('function effectiveAudioBusVolume(bus: AudioBus): number {');
    expect(teller).toContain('target.volume = Math.max(0, effectiveAudioBusVolume(fade.bus) * (1 - fadeProgress));');
    expect(teller).toContain('syncActiveAudioFades();');
    expect(teller).toContain("fadeAudioOut(audio, OLD_ED_FADE_OUT_MS, 'video');");
    expect(teller).toContain("audios.set(backgroundMusic, backgroundUsesVideoVolume() ? 'video' : 'bgm');");
    expect(teller).toContain("voice.videoBus ? 'video' : 'sfx'");
    expect(video).toContain('function retryUnmutedNativePlayback() {');
    expect(video).toContain('autoplayMutedFallback = true;');
    expect(shoot).toContain('if (runtime) runtime.SoundManager.volume = clamped;');
    expect(shoot).toContain('loaded.SoundManager.volume = effectiveSfxVolume();');
    const runtime = read('../src/story/shootPanelRuntime.ts');
    expect(runtime).toContain("readonly SoundManager: ShootPanelLive2D['SoundManager'];");
  });

  it('loops authored loop SEs, honors stop controls and pauses BGM in place', () => {
    const play = teller.slice(
      teller.indexOf('function playAudio('),
      teller.indexOf('function updateLine('),
    );
    expect(play).toContain('const control = seAudioControl(normalizedAudio);');
    expect(play).toContain('stopEffectVoices((voice) => voice.loop);');
    expect(play).toContain('stopEffectVoices((voice) => voice.loop && voice.stem === stem);');
    expect(play).toContain('const loop = audioPlayback.loop ?? isLoopingSeAudio(normalizedAudio);');
    expect(play).toContain('sePlayer.loop = loop;');
    expect(play).toContain('src: normalizedAudio, stem, loop, videoBus,');
    expect(play).toContain('sePlayer.currentTime = startAt;');
    const audio = teller.slice(
      teller.indexOf('function updateAudio('),
      teller.indexOf('function playAudio('),
    );
    expect(audio).toContain("if (control === '/audio/bgm/bgm_pause.m4a') {");
    expect(audio).toContain('startTime = backgroundMusic.currentTime;');
    expect(audio).toContain('backgroundMusic.pause();');
    expect(audio).toContain('return Promise.resolve(false);');
    expect(audio).toContain("const unpausing = control === '/audio/bgm/bgm_unpause.m4a';");
  });
});
