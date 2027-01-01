<script setup lang="ts">
import { computed } from 'vue';
import { settings } from '../../story/settings';
import { slotFreedSizeLabel, warmSlotFreedSize } from '../../story/offlineSizes';

const props = defineProps<{ slotKey: string }>();
// eslint-disable-next-line no-spaced-func
const emit = defineEmits<{
  (event: 'click'): void,
}>();

const freedSize = computed(() => slotFreedSizeLabel(props.slotKey, settings.language));

function warm() {
  warmSlotFreedSize(props.slotKey, settings.language).catch(() => undefined);
}

function onClick(event: MouseEvent) {
  (event.currentTarget as HTMLButtonElement | null)?.blur();
  emit('click');
}
</script>

<template>
  <span class="delete-downloaded-control" @mouseenter="warm" @focusin="warm">
    <button type="button" class="menu-button delete-downloaded-button"
      :aria-label="freedSize ? `Delete downloaded · frees ${freedSize}` : 'Delete downloaded'"
      @click.stop="onClick">
      Delete downloaded
    </button>
    <span class="delete-downloaded-tooltip" role="tooltip" aria-hidden="true">
      {{ freedSize ? `Frees ${freedSize}` : 'Calculating free space…' }}
    </span>
  </span>
</template>

<style scoped>
.delete-downloaded-control {
  position:relative;
  z-index:3;
  display:inline-flex;
  align-items:center;
}
.delete-downloaded-button {
  --button-border:#ff9b9b;
  color:#ff9b9b;
  font-size:.76em;
}
.delete-downloaded-button:hover,
.delete-downloaded-button:focus-visible {
  --button-border:#ffb3b3;
  color:#ffb3b3;
}
.delete-downloaded-tooltip {
  position:absolute;
  right:0;
  bottom:calc(100% + 6px);
  z-index:60;
  padding:.32em .58em;
  border:1px solid #ffb066;
  border-radius:2px;
  background:#11151bf2;
  color:#f4f5f7;
  font-family:var(--font-body);
  font-size:.72em;
  font-stretch:normal;
  font-weight:400;
  line-height:1.3;
  letter-spacing:normal;
  text-transform:none;
  text-shadow:none;
  white-space:nowrap;
  box-shadow:0 2px 10px #000a;
  opacity:0;
  visibility:hidden;
  pointer-events:none;
  transition:opacity .12s ease;
}
.delete-downloaded-control:hover .delete-downloaded-tooltip,
.delete-downloaded-control:focus-within .delete-downloaded-tooltip {
  opacity:1;
  visibility:visible;
}
</style>
