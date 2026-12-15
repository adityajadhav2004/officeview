<script setup lang="ts">
import { computed } from 'vue';
import { Building2, ShieldCheck, Sparkles } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import SectionCard from '@/components/app/SectionCard.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import MetricTiles from '@/components/office/MetricTiles.vue';
import RevenueChart from '@/components/office/RevenueChart.vue';
import ActivityFeed from '@/components/office/ActivityFeed.vue';
import { useEmployeeMetrics, useStandards } from '@/composables/queries';
import { useCountUp } from '@/composables/useCountUp';
import { BAND_HEX, bandOf, money, pct } from '@/lib/format';

/** One person's performance dashboard (used by /me and /people/:id; the API enforces who may see it). */
const props = defineProps<{ employeeId: string }>();
const metrics = useEmployeeMetrics(() => props.employeeId);
const standards = useStandards();
const m = computed(() => metrics.data.value);
const score = useCountUp(() => m.value?.score ?? 0);
const R = 54;
const C = 2 * Math.PI * R;

const standardRows = computed(() => {
  const s = standards.data.value;
  const x = m.value;
  if (!s || !x) return [];
  return [
    ...(x.employee.tracksRevenue
      ? [
          {
            label: 'Revenue',
            target: `${money(s.revenueTargetPerMonth)}/mo`,
            ratio: x.ratios.revenue,
            weight: '50%',
          },
        ]
      : []),
    {
      label: 'Follow-up',
      target: `≥ ${pct(s.minFollowUpRate)}`,
      ratio: x.ratios.followUp,
      weight: x.employee.tracksRevenue ? '25%' : '50%',
    },
    {
      label: 'Response',
      target: `≤ ${s.maxResponseHours}h avg`,
      ratio: x.ratios.response,
      weight: x.employee.tracksRevenue ? '25%' : '50%',
    },
  ];
});
const verdict = computed(() => {
  const s = m.value?.score ?? 0;
  return s >= 85
    ? 'On standard — keep the rhythm'
    : s >= 65
      ? 'Close to standard'
      : 'Below standard — focus on the red bars';
});
</script>

<template>
  <div class="space-y-4">
    <p
      v-if="metrics.isError.value"
      role="alert"
      class="rounded-xl bg-danger/10 px-4 py-3 text-[13px] text-danger-ink"
    >
      {{ metrics.error.value?.message }}
    </p>

    <!-- Hero: aurora gradient + liquid glass -->
    <section
      class="relative overflow-hidden rounded-3xl p-6 text-white shadow-[var(--shadow-float)] md:p-8"
      style="background: var(--hero-gradient)"
    >
      <div
        class="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/15 blur-3xl"
      />
      <div
        class="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-white/10 blur-3xl"
      />
      <div class="relative flex flex-wrap items-center gap-6">
        <div class="flex min-w-0 flex-1 items-center gap-4">
          <PersonAvatar
            :id="employeeId"
            :name="m?.employee.name ?? '…'"
            size="lg"
            class="!size-16 !text-lg ring-4 !ring-white/30"
          />
          <div class="min-w-0">
            <p class="truncate text-[24px] leading-tight font-semibold tracking-tight">
              {{ m?.employee.name ?? 'Loading…' }}
            </p>
            <p class="truncate text-[13px] text-white/80">
              {{ m?.employee.title }} · {{ m?.employee.team }} team
            </p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span
                v-if="m?.employee.departmentName"
                class="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-white/25 backdrop-blur"
                ><Building2 class="size-3" />{{ m.employee.departmentName }}</span
              >
              <span
                class="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-white/25 backdrop-blur"
                ><Sparkles class="size-3" />{{ verdict }}</span
              >
            </div>
          </div>
        </div>

        <!-- Score orb -->
        <div
          class="relative grid size-[136px] shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/30 backdrop-blur-xl"
          role="img"
          :aria-label="`Score ${m?.score ?? 0} of 100`"
        >
          <div
            class="absolute inset-3 rounded-full opacity-60 blur-2xl"
            :style="{ background: BAND_HEX[bandOf(m?.score ?? 0)] }"
          />
          <svg width="128" height="128" class="relative -rotate-90">
            <circle
              cx="64"
              cy="64"
              :r="R"
              fill="none"
              stroke="oklch(1 0 0 / 0.2)"
              stroke-width="8"
            />
            <circle
              cx="64"
              cy="64"
              :r="R"
              fill="none"
              stroke="white"
              stroke-width="8"
              stroke-linecap="round"
              :stroke-dasharray="C"
              :stroke-dashoffset="C * (1 - Math.min(100, score) / 100)"
            />
          </svg>
          <div class="absolute text-center">
            <p class="tabular text-[34px] leading-none font-semibold" data-testid="score-badge">
              {{ Math.round(score) }}
            </p>
            <p class="mt-1 text-[10px] tracking-wider text-white/75 uppercase">score</p>
          </div>
        </div>
      </div>

      <!-- standards met, as glass pills -->
      <div v-if="standardRows.length" class="relative mt-6 grid gap-2 sm:grid-cols-3">
        <div
          v-for="r in standardRows"
          :key="r.label"
          class="rounded-2xl bg-white/12 p-3 ring-1 ring-white/25 backdrop-blur-xl"
        >
          <div class="flex items-baseline justify-between">
            <p class="text-[12px] font-medium">{{ r.label }}</p>
            <p class="tabular text-[12px] text-white/80">{{ pct((r.ratio ?? 0) * 100) }} met</p>
          </div>
          <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
            <div
              class="h-full rounded-full bg-white transition-all duration-700"
              :style="{ width: `${Math.min(100, (r.ratio ?? 0) * 100)}%` }"
            />
          </div>
          <p class="mt-1.5 text-[11px] text-white/70">{{ r.target }} · weight {{ r.weight }}</p>
        </div>
      </div>
      <Skeleton v-else class="relative mt-6 h-[74px] rounded-2xl bg-white/15" />
    </section>

    <div class="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div class="space-y-4">
        <MetricTiles
          :metrics="m"
          :standards="standards.data.value"
          :loading="metrics.isFetching.value"
        />
        <RevenueChart v-if="m && m.employee.tracksRevenue" :data="m.monthly" />
      </div>
      <SectionCard title="Recent activity" flush>
        <div class="max-h-[460px] overflow-y-auto px-3 py-2">
          <ActivityFeed :items="m?.recentActivities ?? []" />
        </div>
      </SectionCard>
    </div>

    <p class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <ShieldCheck class="size-3.5 shrink-0" /> Based only on CRM outcomes and activity. Each view
      of someone's AI analysis is recorded in the audit log.
    </p>
  </div>
</template>
