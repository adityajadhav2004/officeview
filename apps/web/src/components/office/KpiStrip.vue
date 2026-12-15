<script setup lang="ts">
import { AlertTriangle, Gauge, PhoneCall, Trophy, Users2, Wallet } from '@lucide/vue';
import StatCard from '@/components/app/StatCard.vue';
import type { Office } from '@/api/types';
import { compactMoney, pct } from '@/lib/format';

/** scroll: horizontal, snap-scrolling row for phones. */
/** revenue=false: non-sales department, show activity instead of revenue / deals. */
withDefaults(
  defineProps<{ office?: Office; loading: boolean; scroll?: boolean; revenue?: boolean }>(),
  { revenue: true },
);
</script>

<template>
  <section
    aria-label="Key metrics"
    :class="
      scroll
        ? '-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [&>*]:w-[46%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[30%]'
        : 'grid grid-cols-2 gap-2 xl:grid-cols-4'
    "
  >
    <template v-if="revenue">
      <StatCard
        glass
        label="Revenue won"
        :icon="Wallet"
        :value="office?.kpis.totalRevenue"
        :previous="office?.kpis.previous.totalRevenue"
        :format="compactMoney"
        :loading="loading"
        hint="vs previous period"
      />
      <StatCard
        glass
        label="Deals won"
        :icon="Trophy"
        :value="office?.kpis.dealsWon"
        :previous="office?.kpis.previous.dealsWon"
        :loading="loading"
        :hint="`${pct(office?.kpis.winRate)} win rate`"
      />
    </template>
    <template v-else>
      <StatCard
        glass
        label="Calls"
        :icon="PhoneCall"
        :value="office?.kpis.calls"
        :loading="loading"
        hint="logged in range"
      />
      <StatCard
        glass
        label="Meetings"
        :icon="Users2"
        :value="office?.kpis.meetings"
        :loading="loading"
        hint="held in range"
      />
    </template>
    <StatCard
      glass
      label="Average score"
      :icon="Gauge"
      :value="office?.kpis.averageScore"
      :previous="office?.kpis.previous.averageScore"
      :loading="loading"
      hint="against your standards"
    />
    <StatCard
      glass
      label="Below standard"
      :icon="AlertTriangle"
      :value="office?.kpis.belowStandard"
      :loading="loading"
      tone="danger"
      :hint="`of ${office?.kpis.employees ?? 0} people · score < 65`"
    />
  </section>
</template>
