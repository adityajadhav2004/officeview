<script setup lang="ts">
import { computed } from 'vue';
import { useStorage } from '@vueuse/core';
import { perfStats } from './sceneState';
import { useQuality } from '@/composables/useQuality';

/** Always-on, near-free FPS readout (updates once a second from the render loop). Click to collapse. */
const quality = useQuality();
const compact = useStorage('officeview.fps.compact', false);
const tone = computed(() =>
  perfStats.fps >= 50 ? 'bg-emerald-400' : perfStats.fps >= 25 ? 'bg-amber-400' : 'bg-red-500',
);
</script>

<template>
  <button
    type="button"
    class="glass pointer-events-auto flex items-center gap-2 rounded-lg px-2.5 py-1 font-mono text-[11px] tabular-nums"
    data-testid="fps-meter"
    :title="`Render stats · ${quality.tier.value === 'high' ? 'HD' : 'LITE'} · click to ${compact ? 'expand' : 'collapse'}`"
    @click="compact = !compact"
  >
    <span class="size-2 rounded-full" :class="tone" />
    <span class="font-semibold">{{ perfStats.fps }} FPS</span>
    <template v-if="!compact">
      <span class="opacity-60">{{ perfStats.frameMs }} ms</span>
      <span class="opacity-60">{{ perfStats.drawCalls }} calls</span>
      <span class="opacity-60">{{ Math.round(perfStats.triangles / 1000) }}k tris</span>
      <span class="opacity-60">{{ quality.tier.value === 'high' ? 'HD' : 'LITE' }}</span>
    </template>
  </button>
</template>
