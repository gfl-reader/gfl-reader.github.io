<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { FavoriteFilled, FavoriteOutlined } from '@vicons/material';

import { fetchLikeStatus, solveTurnstile, submitLike } from '../../story/tololoLikes';

const buttonEl = ref<HTMLButtonElement>();
const count = ref<number>();
const liked = ref(false);
const busy = ref(false);
const justLiked = ref(false);
const message = ref('Leave a like for Tololo');
let sparkTimer: ReturnType<typeof setTimeout> | undefined;

onMounted(async () => {
  try {
    const status = await fetchLikeStatus();
    count.value = status.count;
    liked.value = status.liked;
    if (status.liked) {
      message.value = 'You already liked Tololo';
    }
  } catch {
    message.value = 'Like counter is unavailable';
  }
});

onUnmounted(() => {
  if (sparkTimer) {
    clearTimeout(sparkTimer);
  }
});

async function like() {
  if (liked.value || busy.value) {
    return;
  }
  busy.value = true;
  message.value = 'Verifying…';
  try {
    if (!buttonEl.value) {
      throw new Error('Could not start verification.');
    }
    const token = await solveTurnstile(buttonEl.value);
    const result = await submitLike(token);
    count.value = result.count;
    liked.value = result.liked;
    message.value = result.added ? 'Thanks for liking Tololo!' : 'You already liked Tololo';
    if (result.added) {
      justLiked.value = true;
      sparkTimer = setTimeout(() => {
        justLiked.value = false;
      }, 1000);
    }
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Could not leave a like.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <span class="tololo-like-wrap">
    <button
      ref="buttonEl"
      class="tololo-like menu-button"
      :class="{ liked, busy }"
      type="button"
      :disabled="liked || busy"
      :aria-pressed="liked"
      :aria-label="`${liked ? 'Liked Tololo' : 'Like Tololo'} (${count ?? 0} likes)`"
      :title="message"
      @click="like"
    >
      <img class="tololo-like-face" src="/covers/tololo-like.png" alt="" aria-hidden="true" />
      <favorite-outlined v-if="!liked" class="tololo-like-icon" />
      <favorite-filled v-else class="tololo-like-icon" />
      <span class="tololo-like-count">{{ count ?? '—' }}</span>
    </button>
    <span v-if="justLiked" class="tololo-like-spark" aria-hidden="true">+1 ♥</span>
  </span>
</template>

<style scoped>
.tololo-like-wrap {
  position: relative;
  display: inline-flex;
}
.tololo-like {
  --button-height: 34px;
  display: inline-flex;
  align-items: center;
  gap: .35em;
  padding: 0 .65em 0 .4em;
  font-size: .84em;
  white-space: nowrap;
}
.tololo-like:hover:not(:disabled) .tololo-like-icon {
  color: #f472a6;
}
.tololo-like.liked {
  --button-border: #f472a6;
  --button-fill: #351c26;
  color: #ff9ec4;
}
.tololo-like:disabled {
  cursor: default;
}
.tololo-like-face {
  height: calc(var(--button-height) - 4px);
  width: auto;
  display: block;
  border-radius: 2px;
}
.tololo-like-icon {
  width: 1.05em;
  height: 1.05em;
}
.tololo-like.liked .tololo-like-icon {
  color: #ff8bb8;
}
.tololo-like-count {
  min-width: 1.5em;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.tololo-like-spark {
  position: absolute;
  left: calc(100% + 6px);
  bottom: 45%;
  color: #f472a6;
  font-size: .82em;
  font-weight: 700;
  letter-spacing: .04em;
  white-space: nowrap;
  pointer-events: none;
  text-shadow: 0 1px 4px #000c;
  animation: tololo-like-pop 1s ease-out forwards;
}
@keyframes tololo-like-pop {
  0% {
    opacity: 0;
    transform: translate(0, 4px) scale(.85);
  }
  25% {
    opacity: 1;
    transform: translate(4px, -2px) scale(1.1);
  }
  100% {
    opacity: 0;
    transform: translate(10px, -14px) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tololo-like-spark {
    animation: tololo-like-fade 1s ease-out forwards;
  }
  @keyframes tololo-like-fade {
    0%, 70% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
}
</style>

<style>
/* Anchored at the like button so an interaction-required challenge appears in place. */
.tololo-turnstile-host {
  position: fixed;
  z-index: 10000;
  width: max-content;
  height: max-content;
  max-width: calc(100vw - 16px);
}
</style>
