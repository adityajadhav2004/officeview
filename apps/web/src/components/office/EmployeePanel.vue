<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import TaskDialog from '@/components/tasks/TaskDialog.vue';
import type { Workload } from '@/api/types';
import { Briefcase, ListPlus, Lock, Sparkles, UserRound } from '@lucide/vue';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import ScoreRing from '@/components/app/ScoreRing.vue';
import StatusDot from '@/components/app/StatusDot.vue';
import MetricTiles from './MetricTiles.vue';
import RevenueChart from './RevenueChart.vue';
import ActivityFeed from './ActivityFeed.vue';
import AnalysisResult from './AnalysisResult.vue';
import { useAnalysis, useEmployeeMetrics, useStandards } from '@/composables/queries';
import { liveStatus } from '@/composables/useLive';
import { useSelectionStore } from '@/stores/selection';
import { useRangeStore } from '@/stores/range';
import { compactMoney, shortDate, STAGE_META, stageLabel, WORKLOAD_META } from '@/lib/format';

const props = defineProps<{
  statusOf?: (id: string) => import('@/api/types').LiveStatus | undefined;
  workloadOf?: (id: string) => Workload | undefined;
}>();
const selection = useSelectionStore();
const range = useRangeStore();
const id = computed(() => selection.selectedId);
const router = useRouter();
const assignOpen = ref(false);
const workload = computed(() => (id.value ? props.workloadOf?.(id.value) : undefined));
const metrics = useEmployeeMetrics(id);
const standards = useStandards();
const analysis = useAnalysis();
watch([id, () => range.from, () => range.to], () => analysis.reset());

const open = computed({ get: () => !!id.value, set: (v) => !v && selection.select(null) });
const m = computed(() => metrics.data.value);
const status = computed(() =>
  id.value ? (liveStatus.get(id.value) ?? props.statusOf?.(id.value) ?? 'WORKING') : 'WORKING',
);
</script>

<template>
  <!-- Non-modal so the 3D office stays interactive; outside clicks don't close it. -->
  <Sheet v-model:open="open" :modal="false">
    <SheetContent
      side="right"
      class="w-full gap-0 overflow-y-auto border-l-0 bg-surface/92 p-0 shadow-[var(--shadow-float)] backdrop-blur-xl sm:max-w-[480px] md:!top-[72px] md:!right-3 md:!bottom-3 md:!h-auto md:rounded-2xl md:border"
      data-testid="employee-panel"
      @interact-outside.prevent
      @open-auto-focus.prevent
    >
      <SheetHeader class="gap-0 border-b px-5 pt-5 pb-4">
        <div class="flex items-center gap-3.5">
          <PersonAvatar :id="id" :name="m?.employee.name ?? '…'" size="lg" />
          <div class="min-w-0 flex-1">
            <SheetTitle class="truncate text-[17px]">{{
              m?.employee.name ?? 'Loading…'
            }}</SheetTitle>
            <SheetDescription class="truncate text-[12px]"
              >{{ m?.employee.title }} · {{ m?.employee.team }} team</SheetDescription
            >
            <StatusDot class="mt-1" :status="status" label />
          </div>
          <ScoreRing v-if="m" :score="m.score" :size="58" />
          <Skeleton v-else class="size-[58px] rounded-full" />
        </div>
        <p class="mt-3 text-[11px] text-muted-foreground">
          {{ shortDate(range.from) }} – {{ shortDate(range.to) }} · score = 50% revenue + 25%
          follow-up + 25% response
        </p>
        <div class="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="Actions">
          <Button
            variant="outline"
            size="sm"
            class="bg-surface"
            :disabled="!id"
            data-testid="action-profile"
            @click="router.push(`/people/${id}`)"
            ><UserRound class="size-3.5" /> Profile</Button
          >
          <Button
            variant="outline"
            size="sm"
            class="bg-surface"
            :disabled="!id"
            data-testid="action-assign"
            @click="assignOpen = true"
            ><ListPlus class="size-3.5" /> Assign task</Button
          >
          <Button
            variant="outline"
            size="sm"
            class="bg-surface"
            :disabled="!id"
            data-testid="action-deals"
            @click="router.push(`/crm/deals?owner=${id}`)"
            ><Briefcase class="size-3.5" /> Deals</Button
          >
        </div>
      </SheetHeader>

      <Tabs default-value="overview" class="flex-col gap-0">
        <TabsList class="mx-5 mt-4 h-9 w-[calc(100%-2.5rem)]">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="deals">Deals</TabsTrigger>
          <TabsTrigger value="ai"><Sparkles class="size-3.5" /> AI</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" class="space-y-3 px-5 py-4">
          <div
            v-if="workload"
            class="surface flex items-center gap-3 rounded-xl px-3 py-2.5"
            data-testid="workload"
          >
            <div class="flex-1">
              <p class="text-[11px] font-medium text-muted-foreground">Workload right now</p>
              <p class="text-[13px]">
                <b class="tabular">{{ workload.openDeals }}</b> open deals ·
                <b class="tabular">{{ workload.openTasks }}</b> open tasks
                <span v-if="workload.overdueTasks" class="text-danger-ink"
                  >· {{ workload.overdueTasks }} overdue</span
                >
              </p>
            </div>
            <span
              class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="WORKLOAD_META[workload.level].cls"
              >{{ WORKLOAD_META[workload.level].label }}</span
            >
          </div>
          <MetricTiles
            :metrics="m"
            :standards="standards.data.value"
            :loading="metrics.isFetching.value"
          />
          <RevenueChart v-if="m" :data="m.monthly" />
        </TabsContent>

        <TabsContent value="activity" class="px-4 py-3">
          <ActivityFeed v-if="m" :items="m.recentActivities" />
        </TabsContent>

        <TabsContent value="deals" class="px-5 py-4">
          <ul v-if="m?.deals.length" class="space-y-1.5">
            <li
              v-for="d in m.deals"
              :key="d.id"
              class="surface flex items-center gap-3 rounded-xl px-3 py-2"
            >
              <span class="size-2 shrink-0 rounded-full" :class="STAGE_META[d.stage].dot" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13px] font-medium">{{ d.companyName }}</p>
                <p class="truncate text-[11px] text-muted-foreground">
                  {{ d.title }} · {{ stageLabel(d.stage) }}
                </p>
              </div>
              <div class="text-right">
                <p class="tabular text-[13px] font-semibold">{{ compactMoney(d.value) }}</p>
                <p class="text-[11px] text-muted-foreground">
                  {{ shortDate(d.closedAt ?? d.createdAt) }}
                </p>
              </div>
            </li>
          </ul>
          <p v-else class="py-8 text-center text-[13px] text-muted-foreground">
            No deals in this range.
          </p>
        </TabsContent>

        <TabsContent value="ai" class="space-y-4 px-5 py-4">
          <div class="rounded-xl bg-lavender p-4">
            <p class="text-[13px] font-semibold text-lavender-foreground">Performance analysis</p>
            <p class="mt-1 text-[12px] text-lavender-foreground/80">
              Judged only on CRM outcomes and activity against your standards, the previous period
              and the team average. Every claim cites a number.
            </p>
            <Button
              class="mt-3 w-full"
              :disabled="!id || analysis.isPending.value"
              data-testid="analyse-button"
              @click="id && analysis.mutate(id)"
            >
              <Sparkles
                class="size-4"
                :class="analysis.isPending.value ? 'animate-pulse-soft' : ''"
              />
              {{
                analysis.isPending.value
                  ? 'Analysing…'
                  : analysis.data.value
                    ? 'Re-run analysis'
                    : 'Analyse with AI'
              }}
            </Button>
            <p class="mt-2 flex items-center gap-1 text-[11px] text-lavender-foreground/70">
              <Lock class="size-3" /> Viewing another person's analysis is audit-logged.
            </p>
          </div>
          <div v-if="analysis.isPending.value" class="space-y-2">
            <Skeleton class="h-6 w-1/2" /><Skeleton class="h-16" /><Skeleton class="h-24" />
          </div>
          <AnalysisResult v-else-if="analysis.data.value" :report="analysis.data.value" />
        </TabsContent>
      </Tabs>
    </SheetContent>
  </Sheet>
  <TaskDialog v-model:open="assignOpen" :assignee-id="id" />
</template>
