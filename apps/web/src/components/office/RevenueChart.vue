<script setup lang="ts">
import { VisAxis, VisGroupedBar, VisLine, VisXYContainer } from '@unovis/vue';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import type { EmployeeMetrics } from '@/api/types';
import { compactMoney } from '@/lib/format';

type Point = EmployeeMetrics['monthly'][number];
defineProps<{ data: Point[] }>();
const config = {
  revenue: { label: 'Revenue', color: 'var(--chart-1)' },
  target: { label: 'Target', color: 'var(--chart-4)' },
} satisfies ChartConfig;
const x = (_: Point, i: number) => i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
</script>

<template>
  <figure aria-label="Monthly revenue against target" class="surface rounded-xl p-3">
    <figcaption class="mb-2 flex items-center justify-between">
      <span class="text-[12px] font-semibold">Monthly revenue</span>
      <span class="flex gap-3 text-[11px] text-muted-foreground">
        <span class="flex items-center gap-1"
          ><span class="size-2 rounded-sm bg-chart-1" /> Revenue</span
        >
        <span class="flex items-center gap-1"
          ><span class="h-0 w-3 border-t-2 border-dashed border-chart-4" /> Target</span
        >
      </span>
    </figcaption>
    <ChartContainer :config="config" class="aspect-auto h-40 w-full">
      <VisXYContainer :data="data" :margin="{ left: 4, right: 4 }">
        <VisGroupedBar
          :x="x"
          :y="[(d: Point) => d.revenue]"
          :color="['var(--chart-1)']"
          :rounded-corners="4"
          :bar-padding="0.3"
        />
        <VisLine
          :x="x"
          :y="(d: Point) => d.target"
          color="var(--chart-4)"
          :line-width="1.5"
          :line-dash-array="[5, 4]"
        />
        <VisAxis
          type="x"
          :tick-format="(i: number) => MONTHS[Number(data[i]?.month.slice(5)) - 1] ?? ''"
          :num-ticks="data.length"
          :grid-line="false"
          :domain-line="false"
        />
        <VisAxis
          type="y"
          :tick-format="(v: number) => compactMoney(v)"
          :num-ticks="3"
          :domain-line="false"
        />
      </VisXYContainer>
    </ChartContainer>
  </figure>
</template>
