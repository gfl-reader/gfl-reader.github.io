<script setup lang="ts">
/**
 * Mounted once by StorySimulator. Polls only while the Gamepad API is
 * available, gamepad input is enabled in settings, and the document is
 * visible/focused. Actions reuse the reader's existing controls and event
 * handlers; no story business logic lives here.
 */
import {
  computed, nextTick, onMounted, onUnmounted, ref, watch,
} from 'vue';

import { settings } from '../../story/settings';
import { friendlyGamepadName, gamepadStatus } from '../../story/gamepadStatus';
import {
  GamepadInput,
  chooseDirectionalCandidate,
  findUsableGamepad,
  usesCompatibilityLayout,
  type GamepadAction,
  type GamepadDirection,
  type GamepadSnapshot,
  type NavigationRect,
} from '../../story/gamepad';
import {
  ADVANCE_HOLD_END_EVENT, ADVANCE_HOLD_START_EVENT,
} from '../../story/advanceHold';

const FOCUS_CLASS = 'gamepad-focus-visible';
const FOCUSABLE_SELECTOR = [
  'button', 'a[href]', 'input', 'select', '[role="button"]', '[role="link"]',
  '[role="menuitem"]', '[role="option"]', '[role="tab"]', '[role="checkbox"]',
  '[role="radio"]', '[role="switch"]', '[tabindex]',
].join(',');
const TEXT_INPUT_TYPES = new Set([
  'text', 'search', 'email', 'number', 'password', 'tel', 'url', 'date',
  'datetime-local', 'month', 'time', 'week',
]);

type PromptContext =
  | 'none' | 'home' | 'reading' | 'choices' | 'log' | 'timeline' | 'hidden'
  | 'video' | 'resume' | 'end' | 'menu';
interface ButtonPrompt {
  glyph: string;
  label: string;
}
const HOME_PROMPTS: ButtonPrompt[] = [
  { glyph: 'D-pad', label: 'Navigate' },
  { glyph: 'A', label: 'Select' },
  { glyph: 'B', label: 'Back' },
];

const engine = new GamepadInput();
let frame: number | undefined;
let disposed = false;
/** Held A shares StoryTeller's hold-to-advance loop for normal reading only. */
let gamepadAdvanceHoldArmed = false;
let gamepadAdvanceHoldActive = false;
const promptContext = ref<PromptContext>('none');
const hintVisible = computed(() => settings.enableGamepad && gamepadStatus.connected
  && promptContext.value === 'home');
const hintPrompts = HOME_PROMPTS;

function glyphTone(glyph: string): string {
  if (glyph === 'A') return 'a';
  if (glyph === 'B') return 'b';
  if (glyph === 'X') return 'x';
  if (glyph === 'Y') return 'y';
  return 'neutral';
}

function isGamepadApiSupported(): boolean {
  return typeof navigator !== 'undefined'
    && typeof navigator.getGamepads === 'function'
    && typeof window !== 'undefined'
    && typeof window.requestAnimationFrame === 'function';
}

function isVisible(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) {
    return false;
  }
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden'
    || style.visibility === 'collapse') {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && element.getClientRects().length > 0;
}

function visibleIn<T extends HTMLElement>(root: ParentNode, selector: string): T[] {
  return Array.from(root.querySelectorAll<T>(selector)).filter(isVisible);
}

/** Topmost open Naive UI modal/drawer. Modal roots are zero-sized wrappers. */
function findNaiveOverlay(): HTMLElement | null {
  const containers = Array.from(document.querySelectorAll<HTMLElement>(
    '.n-modal-container, .n-drawer-container',
  ));
  for (let i = containers.length - 1; i >= 0; i -= 1) {
    const overlay = containers[i];
    const style = window.getComputedStyle(overlay);
    const shown = style.display !== 'none' && style.visibility !== 'hidden';
    if (shown && overlay.classList.contains('n-modal-container')) {
      // Naive keeps a closing modal in the DOM while its leave transition
      // fades out. It is no longer interactive, so B must reach the drawer
      // underneath immediately instead of "closing" the ghost modal again.
      const openModals = visibleIn<HTMLElement>(overlay, '.n-modal').filter((modal) => (
        !/-leave-(active|to)\b/.test(modal.className)
      ));
      if (openModals.length > 0) {
        return overlay;
      }
    } else if (shown && isVisible(overlay)) {
      // The drawer container stays in the DOM after the first open; only its
      // inner .n-drawer panel is hidden when closed.
      const drawer = overlay.querySelector<HTMLElement>('.n-drawer');
      if (drawer && isVisible(drawer) && !/-leave-(active|to)\b/.test(drawer.className)) {
        return overlay;
      }
    }
  }
  return null;
}

/** Context for the unobtrusive button-prompt bar shown only while connected. */
function detectPromptContext(): PromptContext {
  if (findNaiveOverlay()) {
    return 'menu';
  }
  if (visibleIn<HTMLElement>(document, '.reading-home')[0]) {
    return 'home';
  }
  const background = visibleIn<HTMLElement>(document, '.story-background')[0];
  if (!background) {
    return 'none';
  }
  if (visibleIn<HTMLElement>(background, '.pv-overlay')[0]) {
    return 'video';
  }
  const viewerOverlay = visibleIn<HTMLElement>(background, '.viewer-overlay').pop();
  if (viewerOverlay) {
    return viewerOverlay.querySelector('.resume-card') ? 'resume' : 'end';
  }
  if (background.classList.contains('is-logging')) {
    return 'log';
  }
  if (background.classList.contains('ui-hidden')) {
    return 'hidden';
  }
  if (visibleIn<HTMLElement>(background, '.timeline-panel')[0]) {
    return 'timeline';
  }
  const optionsWrap = visibleIn<HTMLElement>(background, '.options')[0];
  if (optionsWrap && visibleIn<HTMLButtonElement>(optionsWrap, 'button').length > 0) {
    return 'choices';
  }
  return 'reading';
}

/** Focus must stay untouched while the user is typing into a text field. */
function isTypingElement(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  if (element.isContentEditable) {
    return true;
  }
  if (element.tagName === 'TEXTAREA') {
    return true;
  }
  if (element instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(element.type.toLowerCase());
  }
  return false;
}

function clearGamepadFocus() {
  document.querySelectorAll(`.${FOCUS_CLASS}, .gamepad-focus-card`).forEach((element) => {
    element.classList.remove(FOCUS_CLASS, 'gamepad-focus-card');
  });
}

function focusGamepad(element: HTMLElement, options: { reveal?: boolean } = {}) {
  clearGamepadFocus();
  const card = element.closest<HTMLElement>('.story-card');
  if (card) {
    // The card's clip-path/overflow clips the transparent hit button's own
    // outline, so the visible highlight is drawn on the unclipped card root.
    card.classList.add('gamepad-focus-card');
  }
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1');
  }
  element.classList.add(FOCUS_CLASS);
  element.focus({ preventScroll: true });
  if (options.reveal !== false && !element.closest('.story-chart')) {
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function isFocusableCandidate(element: HTMLElement): boolean {
  if (!isVisible(element)) {
    return false;
  }
  if (element.matches(':disabled, [aria-disabled="true"]')) {
    return false;
  }
  if (element.closest('[inert], [aria-hidden="true"]')) {
    return false;
  }
  // B/Escape already closes dialogs; decorative Vue Flow lane labels are not
  // selectable stage nodes and disabled menu entries would swallow A presses.
  if (element.matches('.n-base-close, .vue-flow__node-lane-label')) {
    return false;
  }
  if (element.matches('[role="menuitem"]')) {
    const content = element.querySelector<HTMLElement>(':scope > .n-menu-item-content');
    if (content?.classList.contains('n-menu-item-content--disabled')) {
      return false;
    }
  }
  if (element.matches('input')) {
    const input = element as HTMLInputElement;
    if (input.type === 'file' || input.type === 'hidden') {
      return false;
    }
    // Text-entry controls are pointer/keyboard targets; D-pad focus skips them
    // so a gamepad can never trap itself inside a search box.
    if (!['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color'].includes(input.type)) {
      return false;
    }
  }
  // Card hit areas are the primary target. Download and mark-read icon
  // buttons stay mouse/touch so a held D-pad cannot toggle progress accidentally.
  if (element.matches('.offline-button, .mark-button')) {
    return false;
  }
  return !element.isContentEditable;
}

function focusablesIn(scope: ParentNode): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
    .filter(isFocusableCandidate);
}

function currentFocus(candidates: HTMLElement[]): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && candidates.includes(active) ? active : null;
}

function rectOf(element: HTMLElement): NavigationRect {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
  };
}

function moveFocus(
  scope: ParentNode,
  direction: GamepadDirection,
  initialTarget?: HTMLElement | null,
  linearVertical = false,
  reveal = true,
) {
  const candidates = focusablesIn(scope);
  if (candidates.length === 0) {
    return;
  }
  const active = currentFocus(candidates);
  if (!active) {
    const fallback = initialTarget && candidates.includes(initialTarget)
      ? initialTarget : candidates[0];
    focusGamepad(fallback, { reveal });
    return;
  }
  if (linearVertical && (direction === 'up' || direction === 'down')) {
    // Settings menus read top-to-bottom: DOM order reaches sliders, selects,
    // checkboxes and buttons predictably, including narrow checkbox rows that
    // pure geometric navigation would skip over.
    const nextIndex = candidates.indexOf(active) + (direction === 'down' ? 1 : -1);
    if (nextIndex >= 0 && nextIndex < candidates.length) {
      focusGamepad(candidates[nextIndex], { reveal });
    }
    return;
  }
  const others = candidates.filter((candidate) => candidate !== active).map((candidate) => ({
    value: candidate, rect: rectOf(candidate),
  }));
  const next = chooseDirectionalCandidate(rectOf(active), others, direction);
  if (next) {
    focusGamepad(next, { reveal });
  }
}

function adjustRange(input: HTMLInputElement, direction: 'left' | 'right') {
  const parsedMin = Number(input.min);
  const parsedMax = Number(input.max);
  const min = input.min !== '' && Number.isFinite(parsedMin) ? parsedMin : 0;
  const max = input.max !== '' && Number.isFinite(parsedMax) ? parsedMax : 100;
  let step = input.step === 'any' || input.step === '' ? 1 : Number(input.step);
  if (!Number.isFinite(step) || step <= 0) {
    step = 1;
  }
  const decimals = input.step.includes('.') ? input.step.split('.')[1].length : 0;
  const current = Number(input.value);
  const delta = direction === 'right' ? step : -step;
  const raw = Math.min(max, Math.max(min, current + delta));
  const next = Number(raw.toFixed(Math.min(10, Math.max(decimals, 0))));
  if (next === current) {
    return;
  }
  const field = input;
  field.value = String(next);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function adjustSelect(select: HTMLSelectElement, direction: 'left' | 'right') {
  const enabled = Array.from(select.options).filter((option) => !option.disabled);
  if (enabled.length === 0) {
    return;
  }
  const currentIndex = enabled.findIndex((option) => option.selected);
  const delta = direction === 'right' ? 1 : -1;
  const nextIndex = (currentIndex + delta + enabled.length) % enabled.length;
  if (nextIndex === currentIndex) {
    return;
  }
  const field = select;
  field.selectedIndex = enabled[nextIndex].index;
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function adjustFocusedValue(scope: ParentNode, direction: GamepadDirection): boolean {
  if (direction !== 'left' && direction !== 'right') {
    return false;
  }
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !scope.contains(active)) {
    return false;
  }
  if (active instanceof HTMLInputElement && active.type === 'range') {
    adjustRange(active, direction);
    return true;
  }
  if (active instanceof HTMLSelectElement) {
    adjustSelect(active, direction);
    return true;
  }
  return false;
}

/** Naive menu options keep their click handler on the inner content div. */
function activationTarget(element: HTMLElement): HTMLElement {
  if (element.matches('[role="menuitem"]')) {
    return element.querySelector<HTMLElement>(':scope > .n-menu-item-content') ?? element;
  }
  return element;
}

function activateFocusedOrInitial(scope: ParentNode, initialTarget?: HTMLElement | null) {
  const candidates = focusablesIn(scope);
  if (candidates.length === 0) {
    return;
  }
  const active = currentFocus(candidates);
  if (active) {
    activationTarget(active).click();
    return;
  }
  const fallback = initialTarget && candidates.includes(initialTarget)
    ? initialTarget : candidates[0];
  focusGamepad(fallback);
}

function findByText<T extends HTMLElement>(root: ParentNode, selector: string, labels: string[]) {
  const normalized = labels.map((label) => label.trim().toLowerCase());
  return Array.from(root.querySelectorAll<T>(selector)).find((element) => (
    normalized.includes((element.textContent ?? '').trim().replace(/\s+/g, ' ').toLowerCase())
  )) ?? null;
}

function clickToolbarButton(background: HTMLElement, labels: string[]): boolean {
  const slot = background.querySelector('.button-slot');
  if (!slot) {
    return false;
  }
  const normalized = labels.map((label) => label.trim().toLowerCase());
  // Toolbar buttons contain an attached gamepad glyph element whose text
  // ("Start", "X", ...) must not become part of the button's label.
  const button = Array.from(slot.querySelectorAll<HTMLButtonElement>('button')).find((candidate) => {
    const label = candidate.querySelector<HTMLElement>(':scope > span')?.textContent
      ?? candidate.textContent ?? '';
    return normalized.includes(label.trim().replace(/\s+/g, ' ').toLowerCase());
  });
  if (!button || button.disabled) {
    return false;
  }
  button.click();
  return true;
}

function blurReadingFocus() {
  clearGamepadFocus();
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) {
    active.blur();
  }
}

/** Reuse StoryScene's Space/Enter path, including typewriter/transition skip. */
function dispatchSpace() {
  blurReadingFocus();
  const init = {
    key: ' ',
    code: 'Space',
    bubbles: true,
    cancelable: true,
  };
  document.dispatchEvent(new KeyboardEvent('keypress', init));
}

function armGamepadAdvanceHold() {
  gamepadAdvanceHoldArmed = true;
}

function stopGamepadAdvanceHold() {
  if (gamepadAdvanceHoldActive) {
    gamepadAdvanceHoldActive = false;
    document.dispatchEvent(new Event(ADVANCE_HOLD_END_EVENT));
  }
  gamepadAdvanceHoldArmed = false;
}

/** Signal the first held frame and the release to StoryTeller's hold loop. */
function syncGamepadAdvanceHold(held: boolean) {
  if (held && gamepadAdvanceHoldArmed && !gamepadAdvanceHoldActive) {
    gamepadAdvanceHoldActive = true;
    document.dispatchEvent(new Event(ADVANCE_HOLD_START_EVENT));
    return;
  }
  if (!held && gamepadAdvanceHoldActive) {
    stopGamepadAdvanceHold();
    return;
  }
  if (!held) {
    gamepadAdvanceHoldArmed = false;
  }
}

function currentChartNodeTarget(chart: HTMLElement): HTMLElement | null {
  const current = chart.querySelector<HTMLElement>('.story-node.current');
  const currentNode = current?.closest<HTMLElement>('.vue-flow__node');
  if (currentNode) {
    return currentNode;
  }
  return Array.from(chart.querySelectorAll<HTMLElement>('.vue-flow__node-story'))
    .find((node) => isVisible(node)) ?? null;
}

function closeNaiveOverlay(overlay: HTMLElement): boolean {
  const close = visibleIn<HTMLElement>(overlay, '.n-base-close, [aria-label="Close"]')[0];
  if (close) {
    close.click();
    return true;
  }
  const mask = overlay.querySelector<HTMLElement>('.n-drawer-mask, .n-modal-mask');
  if (mask) {
    mask.click();
    return true;
  }
  return false;
}

function initialViewerOverlayTarget(overlay: HTMLElement): HTMLElement | null {
  if (overlay.querySelector('.resume-card')) {
    return findByText<HTMLButtonElement>(overlay, 'button', ['Resume']);
  }
  if (overlay.querySelector('.end-card')) {
    return overlay.querySelector<HTMLElement>('.end-card .btn-primary')
      ?? findByText<HTMLButtonElement>(overlay, 'button', ['Stay here']);
  }
  if (overlay.classList.contains('story-search-overlay')) {
    return overlay.querySelector<HTMLElement>('.story-search-result')
      ?? overlay.querySelector<HTMLElement>('.story-search-close');
  }
  const chart = overlay.querySelector<HTMLElement>('.story-chart');
  if (chart) {
    return currentChartNodeTarget(chart);
  }
  return null;
}

function handleOverlayAction(overlay: HTMLElement, action: GamepadAction) {
  if (action === 'back') {
    if (overlay.classList.contains('n-drawer-container')
      || overlay.classList.contains('n-modal-container')) {
      closeNaiveOverlay(overlay);
      return;
    }
    const searchClose = overlay.querySelector<HTMLElement>('.story-search-close');
    if (searchClose) {
      searchClose.click();
      return;
    }
    // End cards can always be dismissed safely; the resume prompt requires an
    // explicit Resume / Start over choice, so B leaves it untouched.
    const stay = findByText<HTMLButtonElement>(overlay, 'button', ['Stay here']);
    stay?.click();
    return;
  }
  if (action === 'advance') {
    activateFocusedOrInitial(overlay, initialViewerOverlayTarget(overlay));
    return;
  }
  if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
    if (adjustFocusedValue(overlay, action)) {
      return;
    }
    const chartOverlay = overlay.querySelector('.story-chart') !== null;
    const linearVertical = !chartOverlay && (
      overlay.classList.contains('n-drawer-container')
      || overlay.classList.contains('n-modal-container')
      || overlay.classList.contains('story-search-overlay')
    );
    const initial = initialViewerOverlayTarget(overlay);
    moveFocus(overlay, action, initial, linearVertical);
  }
}

function initialHomeTarget(home: HTMLElement): HTMLElement | null {
  const candidates = focusablesIn(home);
  const preferred = candidates.find((element) => element.matches('#reading-continue button.primary'))
    ?? candidates.find((element) => (
      element.matches('.story-card[data-last-read="true"] .card-hit')
    ))
    ?? candidates.find((element) => element.matches('.timeline .card-hit'))
    ?? candidates.find((element) => element.matches('.topbar-tabs .tab.active'))
    ?? candidates[0]
    ?? null;
  return preferred;
}

function handleHomeAction(home: HTMLElement, action: GamepadAction) {
  if (action === 'back') {
    const back = visibleIn<HTMLButtonElement>(home, '.collection-back')[0];
    back?.click();
    return;
  }
  if (action === 'advance') {
    activateFocusedOrInitial(home, initialHomeTarget(home));
    return;
  }
  if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
    if (adjustFocusedValue(home, action)) {
      return;
    }
    moveFocus(home, action, initialHomeTarget(home));
  }
}

function currentTimelineNode(panel: HTMLElement): HTMLElement | null {
  return panel.querySelector<HTMLElement>('.timeline-node.current')
    ?? panel.querySelector<HTMLElement>('.timeline-node');
}

/** Keep a focused timeline node visible by scrolling only the track, never the page. */
function revealTimelineNode(panel: HTMLElement, target: HTMLElement | null) {
  const track = panel.querySelector<HTMLElement>('.timeline-track');
  if (!track || !target) {
    return;
  }
  const trackRect = track.getBoundingClientRect();
  const nodeRect = target.getBoundingClientRect();
  if (nodeRect.left < trackRect.left) {
    track.scrollLeft += nodeRect.left - trackRect.left - 12;
  } else if (nodeRect.right > trackRect.right) {
    track.scrollLeft += nodeRect.right - trackRect.right + 12;
  }
}

function scrollHistory(background: HTMLElement, direction: 'up' | 'down') {
  const box = background.querySelector<HTMLElement>('.dialog.is-history .text');
  if (!box) {
    return;
  }
  const amount = Math.max(48, Math.round(box.clientHeight * 0.65));
  box.scrollBy({ top: direction === 'down' ? amount : -amount, behavior: 'auto' });
}

function handleReaderAction(background: HTMLElement, action: GamepadAction) {
  const historyOpen = background.classList.contains('is-logging');
  const uiHidden = background.classList.contains('ui-hidden');

  if (action === 'log') {
    // The LOG toolbar button is v-show hidden in log mode but its click
    // handler is the canonical toggle. If the UI is hidden, restore it first
    // so the opened log is actually visible.
    if (uiHidden && !historyOpen) {
      clickToolbarButton(background, ['Show', 'Hide']);
    }
    clickToolbarButton(background, ['Log']);
    return;
  }

  if (historyOpen) {
    if (action === 'back') {
      clickToolbarButton(background, ['Log']);
      return;
    }
    if (action === 'up' || action === 'down') {
      scrollHistory(background, action);
    }
    // Advance/Auto/Timeline/left/right never progress or disturb the modal log.
    return;
  }

  const shootPanel = visibleIn<HTMLElement>(background, '.native-shootpanel')[0];
  if (shootPanel && action === 'advance') {
    // The native ShootPanel modal consumes confirm: A/Cross fires instead of
    // advancing the story (StoryTeller also blocks advancing while it is up).
    const timelinePanelOpen = visibleIn<HTMLElement>(background, '.timeline-panel').length > 0;
    if (!timelinePanelOpen) {
      const fire = shootPanel.querySelector<HTMLButtonElement>('.native-shootpanel__fire');
      if (fire && !fire.disabled) fire.click();
      return;
    }
  }

  if (uiHidden) {
    if (action === 'advance') {
      // StoryScene.next() restores the hidden UI before advancing.
      dispatchSpace();
      return;
    }
    if (action === 'back') {
      clickToolbarButton(background, ['Show', 'Hide']);
    }
    return;
  }

  if (action === 'menu') {
    if (visibleIn<HTMLElement>(background, '.timeline-panel').length > 0) {
      background.querySelector<HTMLElement>('.timeline-toggle')?.click();
    }
    clickToolbarButton(background, ['Menu']);
    return;
  }

  const timelinePanel = visibleIn<HTMLElement>(background, '.timeline-panel')[0];
  if (timelinePanel) {
    if (action === 'timeline' || action === 'back') {
      background.querySelector<HTMLElement>('.timeline-toggle')?.click();
      return;
    }
    if (action === 'advance') {
      activateFocusedOrInitial(timelinePanel, currentTimelineNode(timelinePanel));
      return;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      moveFocus(timelinePanel, action, currentTimelineNode(timelinePanel), false, false);
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && timelinePanel.contains(focused)) {
        revealTimelineNode(timelinePanel, focused);
      }
      return;
    }
    // AUTO/Y remains available while browsing the timeline.
    if (action === 'auto') {
      clickToolbarButton(background, ['Auto']);
    }
    return;
  }

  if (action === 'auto') {
    clickToolbarButton(background, ['Auto']);
    return;
  }

  if (action === 'timeline') {
    const toggle = background.querySelector<HTMLElement>('.timeline-toggle');
    if (!toggle || toggle.classList.contains('video-skip')) {
      return;
    }
    toggle.click();
    nextTick(() => {
      const panel = visibleIn<HTMLElement>(background, '.timeline-panel')[0];
      if (panel) {
        const target = currentTimelineNode(panel);
        if (target) {
          focusGamepad(target, { reveal: false });
          revealTimelineNode(panel, target);
        }
      }
    });
    return;
  }

  const optionsWrap = visibleIn<HTMLElement>(background, '.options')[0];
  const options = optionsWrap ? visibleIn<HTMLButtonElement>(optionsWrap, 'button') : [];

  if (action === 'advance') {
    if (options.length > 0) {
      const active = currentFocus(options);
      if (active) {
        active.click();
      } else {
        focusGamepad(options[0]);
      }
      return;
    }
    armGamepadAdvanceHold();
    dispatchSpace();
    return;
  }

  if (action === 'back') {
    blurReadingFocus();
    clickToolbarButton(background, ['Hide', 'Show']);
    return;
  }

  if (optionsWrap && options.length > 0
    && (action === 'up' || action === 'down' || action === 'left' || action === 'right')) {
    const active = currentFocus(options);
    if (!active) {
      focusGamepad(action === 'up' || action === 'left'
        ? options[options.length - 1] : options[0]);
      return;
    }
    moveFocus(optionsWrap, action, options[0]);
  }
}

function handleAction(action: GamepadAction) {
  if (isTypingElement(document.activeElement)) {
    return;
  }

  const naiveOverlay = findNaiveOverlay();
  if (naiveOverlay) {
    handleOverlayAction(naiveOverlay, action);
    return;
  }

  const searchOverlay = visibleIn<HTMLElement>(document, '.story-search-overlay')[0];
  if (searchOverlay) {
    handleOverlayAction(searchOverlay, action);
    return;
  }

  const globalViewerOverlay = visibleIn<HTMLElement>(document, '.viewer-overlay').pop();
  if (globalViewerOverlay) {
    handleOverlayAction(globalViewerOverlay, action);
    return;
  }

  const home = visibleIn<HTMLElement>(document, '.reading-home')[0];
  if (home) {
    handleHomeAction(home, action);
    return;
  }

  const background = visibleIn<HTMLElement>(document, '.story-background')[0];
  if (!background) {
    return;
  }

  const videoOverlay = visibleIn<HTMLElement>(background, '.pv-overlay')[0];
  if (videoOverlay) {
    if (action === 'back') {
      // Movies can only be skipped through the Skip button; gamepad B
      // activates that control instead of dismissing the stage on click.
      const skipButton = visibleIn<HTMLButtonElement>(background, 'button.video-skip')[0];
      skipButton?.click();
    }
    return;
  }

  handleReaderAction(background, action);
}

function stopLoop() {
  if (frame !== undefined) {
    window.cancelAnimationFrame(frame);
    frame = undefined;
  }
}

function shouldPoll(): boolean {
  return !disposed && isGamepadApiSupported() && settings.enableGamepad
    && document.visibilityState !== 'hidden';
}

function resetConnectionStatus(awaitingInput: boolean) {
  gamepadStatus.connected = false;
  gamepadStatus.awaitingInput = awaitingInput;
  gamepadStatus.id = '';
  gamepadStatus.name = '';
  gamepadStatus.mapping = '';
  gamepadStatus.compatibilityLayout = false;
  gamepadStatus.axes = 0;
  gamepadStatus.buttons = 0;
}

function updateConnectionStatus(pads: ArrayLike<GamepadSnapshot | null | undefined> | null) {
  const pad = findUsableGamepad(pads);
  if (!pad) {
    resetConnectionStatus(true);
    return;
  }
  if (!gamepadStatus.connected) {
    gamepadStatus.lastConnectedAt = Date.now();
  }
  gamepadStatus.connected = true;
  gamepadStatus.awaitingInput = false;
  gamepadStatus.id = pad.id ?? '';
  gamepadStatus.name = friendlyGamepadName(pad.id ?? '');
  gamepadStatus.mapping = pad.mapping || 'unknown';
  gamepadStatus.compatibilityLayout = usesCompatibilityLayout(pad);
  gamepadStatus.axes = pad.axes?.length ?? 0;
  gamepadStatus.buttons = pad.buttons?.length ?? 0;
}

function refreshConnectionStatus() {
  if (!isGamepadApiSupported() || !settings.enableGamepad || disposed
    || document.visibilityState === 'hidden') {
    return;
  }
  try {
    updateConnectionStatus(
      navigator.getGamepads() as ArrayLike<GamepadSnapshot | null | undefined>,
    );
  } catch {
    gamepadStatus.supported = false;
    resetConnectionStatus(false);
  }
}

function tick(now: number) {
  frame = undefined;
  if (!shouldPoll()) {
    engine.suspend();
    resetConnectionStatus(false);
    promptContext.value = 'none';
    return;
  }
  if (!document.hasFocus()) {
    stopGamepadAdvanceHold();
    engine.suspend();
    frame = window.requestAnimationFrame(tick);
    return;
  }
  try {
    const pads = navigator.getGamepads();
    updateConnectionStatus(pads as ArrayLike<GamepadSnapshot | null | undefined>);
    const actions = engine.update(
      pads as ArrayLike<GamepadSnapshot | null | undefined>,
      now,
    );
    // At most one UI action per frame: a combined press (e.g. Down+A) can
    // move focus or activate, never both in the same frame. The engine still
    // remembers every held control for its normal edge/repeat timing.
    if (actions.length > 0 && shouldPoll()
      && !isTypingElement(document.activeElement)) {
      handleAction(actions[0]);
    }
    if (shouldPoll()) {
      syncGamepadAdvanceHold(engine.isActionHeld('advance'));
    }
    promptContext.value = gamepadStatus.connected ? detectPromptContext() : 'none';
  } catch {
    // A browser may reject getGamepads in restricted contexts; fail quiet.
    stopGamepadAdvanceHold();
    engine.suspend();
    gamepadStatus.supported = false;
    resetConnectionStatus(false);
    promptContext.value = 'none';
  }
  if (shouldPoll() && frame === undefined) {
    frame = window.requestAnimationFrame(tick);
  }
}

function startLoop() {
  if (frame === undefined && shouldPoll()) {
    frame = window.requestAnimationFrame(tick);
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    stopGamepadAdvanceHold();
    engine.suspend();
    stopLoop();
    promptContext.value = 'none';
    gamepadStatus.awaitingInput = false;
  } else {
    startLoop();
  }
}

function handleWindowBlur() {
  stopGamepadAdvanceHold();
  engine.suspend();
  clearGamepadFocus();
}

function handleGamepadConnected() {
  refreshConnectionStatus();
  startLoop();
}

function handleGamepadDisconnected() {
  stopGamepadAdvanceHold();
  try {
    engine.update([], performance.now());
  } catch {
    engine.suspend();
  }
  refreshConnectionStatus();
  if (!gamepadStatus.connected) {
    promptContext.value = 'none';
  }
  startLoop();
}

function clearFocusFromOtherInput() {
  clearGamepadFocus();
}

watch(() => settings.enableGamepad, (enabled) => {
  if (enabled) {
    startLoop();
  } else {
    stopGamepadAdvanceHold();
    engine.suspend();
    stopLoop();
    clearGamepadFocus();
    resetConnectionStatus(false);
    promptContext.value = 'none';
  }
});

watch(promptContext, (context) => {
  if (context === 'none') {
    document.documentElement.removeAttribute('data-gamepad-context');
  } else {
    document.documentElement.dataset.gamepadContext = context;
  }
});

onMounted(() => {
  gamepadStatus.supported = isGamepadApiSupported();
  if (!isGamepadApiSupported()) {
    resetConnectionStatus(false);
    return;
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('gamepadconnected', handleGamepadConnected);
  window.addEventListener('gamepaddisconnected', handleGamepadDisconnected);
  window.addEventListener('pointerdown', clearFocusFromOtherInput, true);
  window.addEventListener('keydown', clearFocusFromOtherInput, true);
  startLoop();
});

onUnmounted(() => {
  disposed = true;
  stopGamepadAdvanceHold();
  stopLoop();
  engine.reset();
  clearGamepadFocus();
  resetConnectionStatus(false);
  promptContext.value = 'none';
  document.documentElement.removeAttribute('data-gamepad-context');
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('gamepadconnected', handleGamepadConnected);
  window.removeEventListener('gamepaddisconnected', handleGamepadDisconnected);
  window.removeEventListener('pointerdown', clearFocusFromOtherInput, true);
  window.removeEventListener('keydown', clearFocusFromOtherInput, true);
});
</script>

<template>
  <span class="gamepad-controls" hidden aria-hidden="true"></span>
  <div v-if="hintVisible"
    class="gamepad-hint-bar"
    role="note" aria-label="Gamepad controls">
    <span v-for="prompt in hintPrompts" :key="prompt.glyph + ':' + prompt.label"
      class="gamepad-hint">
      <kbd class="gamepad-key" :class="'gamepad-key--' + glyphTone(prompt.glyph)">
        {{ prompt.glyph }}
      </kbd>
      <span class="gamepad-hint-label">{{ prompt.label }}</span>
    </span>
  </div>
</template>

<style>
.gamepad-focus-visible {
  outline: 2px solid #ffcf7a !important;
  outline-offset: 3px !important;
  box-shadow: 0 0 0 2px #0b0b0d, 0 0 0 4px #ffb347, 0 0 16px rgba(255, 155, 30, 0.55) !important;
  scroll-margin: 96px;
}
.card-hit.gamepad-focus-visible {
  outline: none !important;
  box-shadow: none !important;
}
/* StoryCard clips its children (overflow + clip-path), so an outline on the
 * transparent hit button is invisible. Light the whole card instead. */
.story-card.gamepad-focus-card {
  position: relative;
  z-index: 2;
  filter: drop-shadow(0 0 2px #ffd08a) drop-shadow(0 0 7px #ff9f1a);
}
.story-card.gamepad-focus-card .card-inner {
  opacity: 1 !important;
  filter: brightness(1.1);
}
.story-card.gamepad-focus-card .card-cover::after {
  background: #ffb347 !important;
}
.gamepad-hint-bar {
  position: fixed;
  left: 50%;
  bottom: 0.9rem;
  z-index: 3000;
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.3rem 0.85rem;
  max-width: calc(var(--viewport-width, 100vw) - 2rem);
  box-sizing: border-box;
  padding: 0.34rem 0.82rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(11, 11, 13, 0.82);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
    -webkit-backdrop-filter: blur(6px);
backdrop-filter: blur(6px);
  color: #f4f4f4;
  font-family: var(--font-body);
  font-size: 0.74rem;
  line-height: 1.25;
  pointer-events: none;
  user-select: none;
}
.gamepad-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  white-space: nowrap;
}
.gamepad-hint-label {
  color: rgba(255, 255, 255, 0.9);
  letter-spacing: 0.01em;
}
.gamepad-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.42em;
  height: 1.42em;
  padding: 0 0.34em;
  box-sizing: border-box;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: #e6e8ec;
  color: #101114;
  font-family: var(--font-body);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1;
  /* Host buttons (e.g. .timeline-toggle) set text-shadow; gamepad key caps
   * must not inherit it, matching the other gamepad badges. */
  text-shadow: none;
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.22);
}
.gamepad-key--a { background: #6fd377; }
.gamepad-key--b { background: #ff7b72; }
.gamepad-key--x { background: #6cb4ff; }
.gamepad-key--y { background: #ffd166; }
.gamepad-key--neutral {
  background: #d8dbe0;
  font-size: 0.64rem;
  letter-spacing: 0.02em;
}
/* Button glyphs attached to the real reader controls (toolbar, timeline,
 * textbox advance circle). They are absolutely positioned, so showing or
 * hiding them can never move reader layout or cover dialogue text. */
.gamepad-attached-prompt {
  position: absolute;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 0.16em;
  font-size: clamp(15px, 2vmin, 22px);
  font-style: normal;
  line-height: 1;
  pointer-events: none;
  user-select: none;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.8));
}
.gamepad-attached-prompt .gamepad-key {
  min-width: 1.55em;
  height: 1.55em;
  padding: 0 0.42em;
  font-size: 0.82em;
  border-color: rgba(255, 255, 255, 0.72);
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.2), 0 1px 2px rgba(0, 0, 0, 0.45);
}
.gamepad-attached-prompt .gamepad-key--neutral {
  font-size: 0.62em;
  letter-spacing: 0.02em;
}
.gamepad-attached-prompt--menu,
.gamepad-attached-prompt--log,
.gamepad-attached-prompt--auto,
.gamepad-attached-prompt--hide {
  top: -0.34em;
  right: -0.36em;
}
.story-background.is-logging .gamepad-attached-prompt--log {
  top: 50%;
  right: auto;
  left: calc(100% + 0.36em);
  transform: translateY(-50%);
}
.gamepad-attached-prompt--timeline {
  top: -0.36em;
  right: -0.42em;
}
.gamepad-attached-prompt--closelog {
  top: 0.9em;
  right: 1em;
  font-size: clamp(15px, 2vmin, 22px);
}
/* While connected, the A badge takes the exact place of the native loaded
 * circle (same v-show timing: hidden while the typewriter is running). */
.dialog .corner .loaded-circle.gamepad-advance-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
  /* --corner-scale carries the textbox size and auto-fit shrink factor. */
  --badge-scale: var(--corner-scale, var(--reader-textbox-scale, 1));
  width: calc(20px * var(--badge-scale));
  height: calc(20px * var(--badge-scale));
  margin: calc(-4px * var(--badge-scale)) 0 0 calc(-4px * var(--badge-scale));
  padding: 0;
  border-radius: 50%;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75));
}
.gamepad-advance-glyph .gamepad-key {
  width: calc(20px * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1))));
  height: calc(20px * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1))));
  min-width: calc(20px * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1))));
  padding: 0;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 50%;
  font-size: clamp(
    calc(13px * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1)))),
    calc(1.8vmin * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1)))),
    calc(17px * var(--badge-scale, var(--corner-scale, var(--reader-textbox-scale, 1))))
  );
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.2), 0 1px 2px rgba(0, 0, 0, 0.45);
}
/* In timeline mode A operates on the focused timeline node, not the textbox. */
html[data-gamepad-context="timeline"] .gamepad-advance-glyph {
  display: none !important;
}
@media (max-width: 640px) {
  .gamepad-hint-bar {
    gap: 0.28rem 0.6rem;
    padding: 0.3rem 0.62rem;
    font-size: 0.68rem;
  }
}
</style>
