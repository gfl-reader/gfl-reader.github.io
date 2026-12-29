<script setup lang="ts">
import {
  PORTRAIT_GLOW_FILTER_ID, PORTRAIT_GLOW_TABLE_VALUES,
} from '../../story/portraitGlow';
</script>

<template>
  <svg class="portrait-glow-filter-defs" aria-hidden="true" focusable="false">
    <defs>
      <filter :id="PORTRAIT_GLOW_FILTER_ID" x="0" y="0" width="100%" height="100%"
        color-interpolation-filters="sRGB">
        <feComponentTransfer>
          <feFuncA type="table" :tableValues="PORTRAIT_GLOW_TABLE_VALUES" />
        </feComponentTransfer>
      </filter>
    </defs>
  </svg>
</template>

<style scoped>
.portrait-glow-filter-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  pointer-events: none;
}
</style>
