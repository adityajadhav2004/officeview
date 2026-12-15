<script setup lang="ts">
import { computed } from 'vue';
import { BAND_HEX, bandOf } from '@/lib/format';
import { useCountUp } from '@/composables/useCountUp';

/** Radial progress for a 0-100 score, coloured by band. */
const props = withDefaults(defineProps<{ score: number; size?: number; stroke?: number }>(), {
  size: 56,
  stroke: 5,
});
const r = computed(() => (props.size - props.stroke) / 2);
const c = computed(() => 2 * Math.PI * r.value);
const shown = useCountUp(() => props.score);
const offset = computed(() => c.value * (1 - Math.max(0, Math.min(100, shown.value)) / 100));
</script>

<template>
  <div
    class="relative grid place-items-center"
    :style="{ width: `${size}px`, height: `${size}px` }"
    role="img"
    :aria-label="`Score ${score} of 100`"
  >
    <svg :width="size" :height="size" class="-rotate-90">
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        stroke="var(--border)"
        :stroke-width="stroke"
      />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        :stroke="BAND_HEX[bandOf(score)]"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="c"
        :stroke-dashoffset="offset"
      />
    </svg>
    <span
      class="tabular absolute font-semibold"
      :style="{ fontSize: `${size * 0.3}px` }"
      data-testid="score-badge"
      >{{ Math.round(shown) }}</span
    >
  </div>
</template>
