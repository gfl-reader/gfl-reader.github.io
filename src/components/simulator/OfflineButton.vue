<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  ArrowDownwardOutlined, CloudSyncOutlined, DeleteOutlineOutlined,
  ErrorOutlineOutlined,
} from '@vicons/material';
import { warmOfflineDownloads } from '../../story/offlineSizes';

const props = defineProps<{
  status?: 'saving' | 'saved' | 'error',
  progress?: string,
  /** Formatted download size shown in the custom hover tooltip. */
  size?: string,
  /** Default visible label for the action-button variant ("Download all"). */
  label?: string,
  /** Action phrase used in the accessible label ("Download full arc"). */
  actionName?: string,
  /** Circular icon button used on story cards. */
  compact?: boolean,
  disabled?: boolean,
}>();

// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'click'): void,
}>();

const buttonEl = ref<HTMLButtonElement | null>(null);

function onClick() {
  // Drop focus after activation so the hover tooltip hides as soon as the
  // pointer leaves instead of staying pinned by :focus-within.
  buttonEl.value?.blur();
  emit('click');
}

function warmOnHover() {
  // Delay the heavy manifest/local-cache scan until a download tooltip is
  // actually inspected (keeps home startup light).
  if (props.status !== 'saved') {
    warmOfflineDownloads().catch(() => undefined);
  }
}

const actionName = computed(() => props.actionName ?? props.label ?? 'Download');

const tooltip = computed(() => {
  const size = props.size ? ` · ${props.size}` : '';
  if (props.status === 'saving') {
    return `Downloading${props.progress ? `… ${props.progress}` : '…'}`;
  }
  if (props.status === 'saved') {
    return `Downloaded${size} – click to delete`;
  }
  if (props.status === 'error') {
    return `Download failed – click to retry${size}`;
  }
  const sizeLabel = props.size ? `Download size: ${props.size}` : 'Download for offline';
  return props.compact ? sizeLabel : `${actionName.value} – ${sizeLabel}`;
});

const accessibleLabel = computed(() => {
  if (props.status === 'saved' || props.status === 'saving' || props.status === 'error') {
    return tooltip.value;
  }
  return `${actionName.value} for offline · ${props.size ? `download size ${props.size}` : 'size calculating'}`;
});

const actionLabel = computed(() => {
  if (props.status === 'saving') {
    return props.progress ? `Downloading… ${props.progress}` : 'Downloading…';
  }
  if (props.status === 'saved') {
    return 'Delete download';
  }
  if (props.status === 'error') {
    return 'Retry download';
  }
  return props.label ?? 'Download';
});
</script>

<template>
  <span class="offline-control" :class="{ compact, [`status-${status ?? 'idle'}`]: true }"
    @mouseenter="warmOnHover" @focusin="warmOnHover">
    <button v-if="compact" ref="buttonEl" type="button" class="offline-button" :class="status"
      :aria-label="accessibleLabel" @click.stop="onClick">
      <cloud-sync-outlined v-if="status === 'saving'" class="offline-spin" />
      <delete-outline-outlined v-else-if="status === 'saved'" />
      <error-outline-outlined v-else-if="status === 'error'" />
      <arrow-downward-outlined v-else />
    </button>
    <button v-else ref="buttonEl" type="button" class="menu-button offline-action" :class="status"
      :disabled="disabled" :aria-label="accessibleLabel" @click.stop="onClick">
      <cloud-sync-outlined v-if="status === 'saving'" class="offline-spin" />
      <delete-outline-outlined v-else-if="status === 'saved'" />
      <error-outline-outlined v-else-if="status === 'error'" />
      <arrow-downward-outlined v-else />
      <span>{{ actionLabel }}</span>
    </button>
    <span class="offline-tooltip" role="tooltip" aria-hidden="true">{{ tooltip }}</span>
  </span>
</template>

<style scoped>
.offline-control {
  position: relative;
  z-index: 3;
  flex: none;
  display: inline-flex;
  align-items: center;
}
.offline-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.7em;
  height: 1.7em;
  padding: 0;
  border: 1.5px solid #ff7a0d;
  border-radius: 50%;
  background: #0b0b0dc4;
  color: #ff7a0d;
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
  cursor: pointer;
}
.offline-button svg,
.offline-action svg {
  width: 1em;
  height: 1em;
  flex: none;
}
.offline-button:hover {
  color: #ffd166;
  border-color: #ffb066;
}
.offline-button.saved {
  color: #ff9b9b;
  border-color: #ff9b9b;
}
.offline-button.error {
  color: #ff6b6b;
  border-color: #ff6b6b;
}
.offline-action {
  gap: 0.4em;
  font-size: 0.76em;
}
.offline-action.saved {
  color: #ff9b9b;
  --button-border: #ff9b9b;
}
.offline-action.error {
  color: #ff6b6b;
  --button-border: #ff6b6b;
}
.offline-spin {
  animation: offline-spin 1s linear infinite;
}
@keyframes offline-spin {
  to { transform: rotate(360deg); }
}
.offline-tooltip {
  position: absolute;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 60;
  padding: 0.32em 0.58em;
  border: 1px solid #ffb066;
  border-radius: 2px;
  background: #11151bf2;
  color: #f4f5f7;
  font-family: var(--font-body);
  font-size: 0.72em;
  font-stretch: normal;
  font-weight: 400;
  line-height: 1.3;
  letter-spacing: normal;
  text-transform: none;
  text-shadow: none;
  white-space: nowrap;
  box-shadow: 0 2px 10px #000a;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.12s ease;
}
.offline-control:hover .offline-tooltip,
.offline-control:focus-within .offline-tooltip {
  opacity: 1;
  visibility: visible;
}
</style>
