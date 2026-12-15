<script setup lang="ts">
import { computed } from 'vue';
import { Check, X } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import type { EmployeeMetrics } from '@/api/types';
import { compactMoney, shortDate, STAGE_META, STAGES, stageLabel } from '@/lib/format';

const props = defineProps<{ metrics?: EmployeeMetrics; loading: boolean }>();
const stages = computed(() =>
  STAGES.map(
    (s) =>
      props.metrics?.dealsByStage.find((x) => x.stage === s) ?? { stage: s, count: 0, value: 0 },
  ),
);
const latest = computed(() => props.metrics?.deals.slice(0, 3) ?? []);
</script>

<template>
  <section
    class="glass rounded-2xl px-5 py-4"
    data-testid="deal-timeline"
    aria-label="Deal pipeline"
  >
    <header class="mb-3 flex items-baseline justify-between gap-3">
      <h2 class="text-[13px] font-semibold">Pipeline · {{ metrics?.employee.name ?? '…' }}</h2>
      <span class="text-[11px] text-muted-foreground">deals active in this range</span>
    </header>
    <Skeleton v-if="loading && !metrics" class="h-16 w-full" />
    <template v-else>
      <ol class="flex items-start">
        <li
          v-for="(s, i) in stages"
          :key="s.stage"
          class="relative flex flex-1 flex-col items-center text-center"
        >
          <div
            v-if="i > 0 && s.stage !== 'LOST'"
            class="absolute top-[13px] right-1/2 h-px w-full"
            :class="s.count ? 'bg-primary/60' : 'bg-border'"
          />
          <div
            class="relative z-10 grid size-7 place-items-center rounded-full text-[11px] font-semibold ring-4 ring-background/80 transition-colors"
            :class="
              s.stage === 'LOST'
                ? 'bg-danger/12 text-danger-ink'
                : s.stage === 'WON' && s.count
                  ? 'bg-success text-white'
                  : s.count
                    ? 'bg-primary text-white'
                    : 'bg-surface-muted text-muted-foreground'
            "
          >
            <Check v-if="s.stage === 'WON' && s.count" class="size-3.5" />
            <X v-else-if="s.stage === 'LOST' && s.count" class="size-3.5" />
            <span v-else>{{ s.count }}</span>
          </div>
          <span class="mt-1.5 flex items-center gap-1 text-[11px] font-medium"
            ><span class="size-1.5 rounded-full" :class="STAGE_META[s.stage].dot" />{{
              stageLabel(s.stage)
            }}</span
          >
          <span class="tabular text-[11px] text-muted-foreground"
            >{{ s.count }} · {{ compactMoney(s.value) }}</span
          >
        </li>
      </ol>
      <ul v-if="latest.length" class="mt-3 grid gap-1.5 sm:grid-cols-3">
        <li
          v-for="d in latest"
          :key="d.id"
          class="rounded-lg bg-surface/70 px-2.5 py-1.5 ring-1 ring-border/60"
        >
          <p class="truncate text-[12px] font-medium">{{ d.companyName }}</p>
          <p class="truncate text-[11px] text-muted-foreground">
            {{ stageLabel(d.stage) }} · {{ compactMoney(d.value) }} ·
            {{ shortDate(d.closedAt ?? d.createdAt) }}
          </p>
        </li>
      </ul>
      <p v-else class="mt-2 text-[12px] text-muted-foreground">No deals in this range.</p>
    </template>
  </section>
</template>
