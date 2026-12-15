<script setup lang="ts">
import { computed } from 'vue';
import { CalendarCheck, Clock, Phone, Repeat, Trophy, Wallet } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import type { EmployeeMetrics, Standards } from '@/api/types';
import { compactMoney, hours, pct } from '@/lib/format';

const props = defineProps<{
  metrics?: EmployeeMetrics;
  standards?: Standards;
  loading?: boolean;
}>();
/** Each tile has its own hue: [from, to] for the icon chip + accent. */
const HUES: Record<string, [string, string]> = {
  revenue: ['oklch(0.62 0.19 270)', 'oklch(0.66 0.19 300)'],
  won: ['oklch(0.7 0.15 160)', 'oklch(0.72 0.13 190)'],
  meetings: ['oklch(0.68 0.16 300)', 'oklch(0.72 0.15 340)'],
  calls: ['oklch(0.7 0.13 220)', 'oklch(0.66 0.16 260)'],
  followUp: ['oklch(0.75 0.15 70)', 'oklch(0.7 0.17 40)'],
  response: ['oklch(0.7 0.14 190)', 'oklch(0.68 0.15 160)'],
};
const tiles = computed(() => {
  const x = props.metrics;
  const s = props.standards;
  if (!x) return [];
  const t = [
    ...(x.employee.tracksRevenue
      ? [
          {
            key: 'revenue',
            icon: Wallet,
            label: 'Revenue',
            value: compactMoney(x.revenue),
            hint: s ? `${pct(x.ratios.revenue * 100)} of target` : '',
            progress: x.ratios.revenue,
          },
          {
            key: 'won',
            icon: Trophy,
            label: 'Deals won',
            value: String(x.dealsWon),
            hint: 'closed in range',
          },
        ]
      : []),
    {
      key: 'meetings',
      icon: CalendarCheck,
      label: 'Meetings',
      value: String(x.meetings),
      hint: 'held',
    },
    { key: 'calls', icon: Phone, label: 'Calls', value: String(x.calls), hint: 'logged' },
    {
      key: 'followUp',
      icon: Repeat,
      label: 'Follow-up rate',
      value: pct(x.followUpRate),
      hint: s ? `min ${pct(s.minFollowUpRate)}` : '',
      bad: !!s && x.followUpRate !== null && x.followUpRate < s.minFollowUpRate,
      progress: x.ratios.followUp,
    },
    {
      key: 'response',
      icon: Clock,
      label: 'Avg response',
      value: hours(x.avgResponseHours),
      hint: s ? `max ${s.maxResponseHours}h` : '',
      bad: !!s && x.avgResponseHours !== null && x.avgResponseHours > s.maxResponseHours,
      progress: x.ratios.response,
    },
  ];
  return t;
});
</script>

<template>
  <div v-if="loading && !metrics" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
    <Skeleton v-for="i in 6" :key="i" class="h-[92px] rounded-xl" />
  </div>
  <div v-else class="grid grid-cols-2 gap-2 sm:grid-cols-3">
    <div
      v-for="t in tiles"
      :key="t.key"
      class="surface lift group relative overflow-hidden rounded-xl px-3.5 py-3"
      data-testid="metric-tile"
    >
      <!-- hairline accent -->
      <span
        class="absolute inset-x-0 top-0 h-px opacity-70"
        :style="{
          background: `linear-gradient(90deg, transparent, ${HUES[t.key]![0]}, ${HUES[t.key]![1]}, transparent)`,
        }"
      />
      <div class="flex items-center gap-2">
        <span
          class="grid size-6 place-items-center rounded-lg text-white shadow-sm"
          :style="{ background: `linear-gradient(135deg, ${HUES[t.key]![0]}, ${HUES[t.key]![1]})` }"
        >
          <component :is="t.icon" class="size-3.5" />
        </span>
        <p class="text-[11px] font-medium text-muted-foreground">{{ t.label }}</p>
      </div>
      <p
        class="tabular mt-1.5 text-[19px] font-semibold tracking-tight"
        :class="t.bad ? 'text-danger-ink' : ''"
      >
        {{ t.value }}
      </p>
      <div
        v-if="t.progress !== undefined"
        class="mt-1.5 h-1 overflow-hidden rounded-full bg-border"
      >
        <div
          class="h-full rounded-full transition-all duration-700"
          :style="{
            width: `${Math.min(100, t.progress * 100)}%`,
            background:
              t.progress >= 1
                ? 'linear-gradient(90deg, var(--success), oklch(0.75 0.13 190))'
                : t.progress >= 0.65
                  ? 'linear-gradient(90deg, var(--warning), oklch(0.75 0.15 60))'
                  : 'linear-gradient(90deg, var(--danger), oklch(0.7 0.17 10))',
          }"
        />
      </div>
      <p class="mt-1 text-[10px] text-muted-foreground">{{ t.hint }}</p>
    </div>
  </div>
</template>
