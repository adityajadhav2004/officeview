<script setup lang="ts">
import { computed, type Component } from 'vue';
import { ArrowDownRight, ArrowUpRight } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import { useCountUp } from '@/composables/useCountUp';

const props = defineProps<{
  label: string;
  value?: number | null;
  format?: (n: number) => string;
  icon?: Component;
  /** previous-period value, shows a delta chip */
  previous?: number | null;
  hint?: string;
  tone?: 'default' | 'danger';
  loading?: boolean;
  glass?: boolean;
  /** lower is better (e.g. "below standard") */
  invert?: boolean;
}>();

const shown = useCountUp(() => props.value ?? 0);
const text = computed(() =>
  props.value === null || props.value === undefined
    ? '—'
    : (props.format ?? ((n) => Math.round(n).toLocaleString()))(shown.value),
);
const delta = computed(() => {
  if (
    props.previous === null ||
    props.previous === undefined ||
    props.value === null ||
    props.value === undefined
  )
    return null;
  if (props.previous === 0) return null;
  return ((props.value - props.previous) / Math.abs(props.previous)) * 100;
});
const good = computed(() => (delta.value ?? 0) * (props.invert ? -1 : 1) >= 0);
</script>

<template>
  <div
    class="group flex min-w-0 flex-col gap-2 rounded-xl px-3.5 py-3"
    :class="glass ? 'glass' : 'surface'"
    data-testid="kpi-card"
  >
    <div class="flex items-center gap-2">
      <span
        v-if="icon"
        class="grid size-6 place-items-center rounded-md bg-lavender text-lavender-foreground"
      >
        <component :is="icon" class="size-3.5" />
      </span>
      <span class="truncate text-[12px] font-medium text-muted-foreground">{{ label }}</span>
    </div>
    <Skeleton v-if="loading && (value === undefined || value === null)" class="h-7 w-24" />
    <div v-else class="flex items-baseline gap-2">
      <span
        class="tabular text-[22px] leading-none font-semibold tracking-tight"
        :class="tone === 'danger' && value ? 'text-danger-ink' : ''"
      >
        {{ text }}
      </span>
      <span
        v-if="delta !== null"
        class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular"
        :class="good ? 'bg-success/12 text-success-ink' : 'bg-danger/12 text-danger-ink'"
        :aria-label="`${delta >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(delta))}% vs previous period`"
      >
        <component :is="delta >= 0 ? ArrowUpRight : ArrowDownRight" class="size-3" />{{
          Math.abs(Math.round(delta))
        }}%
      </span>
    </div>
    <p v-if="hint" class="truncate text-[11px] text-muted-foreground">{{ hint }}</p>
  </div>
</template>
