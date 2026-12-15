<script setup lang="ts">
import { computed } from 'vue';
import { CircleAlert, CircleCheck, Minus, Target, TrendingDown, TrendingUp } from '@lucide/vue';
import type { AnalysisReport } from '@/api/types';

const props = defineProps<{ report: AnalysisReport }>();
const r = computed(() => props.report.result);
const verdict = computed(
  () =>
    ({
      on_standard: { label: 'On standard', cls: 'bg-success/12 text-success-ink' },
      close: { label: 'Close to standard', cls: 'bg-warning/18 text-warning-ink' },
      below: { label: 'Below standard', cls: 'bg-danger/12 text-danger-ink' },
    })[r.value.verdict],
);
const trend = computed(
  () =>
    ({
      improving: { icon: TrendingUp, cls: 'text-success-ink' },
      declining: { icon: TrendingDown, cls: 'text-danger-ink' },
      stable: { icon: Minus, cls: 'text-muted-foreground' },
    })[r.value.trend],
);
</script>

<template>
  <section
    class="animate-fade-up space-y-4"
    aria-label="AI performance analysis"
    data-testid="analysis-result"
  >
    <div class="flex flex-wrap items-center gap-2">
      <span class="rounded-full px-2.5 py-1 text-[12px] font-semibold" :class="verdict.cls">{{
        verdict.label
      }}</span>
      <span class="rounded-full bg-surface-muted px-2.5 py-1 text-[12px]"
        >AI score <b class="tabular">{{ r.score }}</b></span
      >
      <span class="rounded-full bg-surface-muted px-2.5 py-1 text-[12px] capitalize"
        >{{ r.confidence }} confidence</span
      >
      <span class="ml-auto text-[11px] text-muted-foreground"
        >{{ report.source === 'offline' ? 'offline analyst' : report.source
        }}{{ report.cached ? ' · cached' : '' }}</span
      >
    </div>

    <div class="surface flex items-start gap-2.5 rounded-xl p-3">
      <component :is="trend.icon" class="mt-0.5 size-4 shrink-0" :class="trend.cls" />
      <p class="text-[13px]">
        <b class="capitalize">{{ r.trend }}.</b> {{ r.trend_evidence }}
      </p>
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div>
        <p class="eyebrow mb-1.5">Strengths</p>
        <ul class="space-y-1.5">
          <li v-for="s in r.strengths" :key="s" class="flex gap-2 text-[13px]">
            <CircleCheck class="mt-0.5 size-3.5 shrink-0 text-success" />{{ s }}
          </li>
          <li v-if="!r.strengths.length" class="text-[13px] text-muted-foreground">
            None identified.
          </li>
        </ul>
      </div>
      <div>
        <p class="eyebrow mb-1.5">Gaps</p>
        <ul class="space-y-1.5">
          <li v-for="g in r.gaps" :key="g" class="flex gap-2 text-[13px]">
            <CircleAlert class="mt-0.5 size-3.5 shrink-0 text-danger" />{{ g }}
          </li>
          <li v-if="!r.gaps.length" class="text-[13px] text-muted-foreground">None identified.</li>
        </ul>
      </div>
    </div>

    <div>
      <p class="eyebrow mb-1.5">Recommended actions</p>
      <ol class="space-y-2">
        <li
          v-for="(a, i) in r.recommended_actions"
          :key="a.action"
          class="surface flex gap-3 rounded-xl p-3"
        >
          <span
            class="tabular grid size-6 shrink-0 place-items-center rounded-full bg-lavender text-[11px] font-semibold text-lavender-foreground"
            >{{ i + 1 }}</span
          >
          <div class="min-w-0 flex-1">
            <p class="text-[13px] font-medium">{{ a.action }}</p>
            <p
              class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground"
            >
              <span class="flex items-center gap-1"><Target class="size-3" /> {{ a.target }}</span>
              <span>{{ a.metric }}</span>
              <span>within {{ a.timeframe_days }} days</span>
            </p>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>
