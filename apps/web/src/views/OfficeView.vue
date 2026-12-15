<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEventListener, useMediaQuery } from '@vueuse/core';
import { ChevronUp, Minimize, SlidersHorizontal, Users } from '@lucide/vue';
import OfficeScene from '@/components/office/OfficeScene.vue';
import FpsMeter from '@/components/office/FpsMeter.vue';
import KpiStrip from '@/components/office/KpiStrip.vue';
import RangeFilter from '@/components/office/RangeFilter.vue';
import SceneControls from '@/components/office/SceneControls.vue';
import TeamPanel from '@/components/office/TeamPanel.vue';
import LiveActivity from '@/components/office/LiveActivity.vue';
import ActivitySummary from '@/components/office/ActivitySummary.vue';
import DealTimeline from '@/components/office/DealTimeline.vue';
import EmployeePanel from '@/components/office/EmployeePanel.vue';
import StandardsSheet from '@/components/office/StandardsSheet.vue';
import type { HudEmployee } from '@/components/office/types';
import { hasWebGL, perfStats, sceneActions } from '@/components/office/sceneState';
import { useEmployeeMetrics, useOffice } from '@/composables/queries';
import { liveStatus } from '@/composables/useLive';
import { mockEmployees } from '@/composables/useOfficeLayout';
import { useSelectionStore } from '@/stores/selection';
import { useAuthStore } from '@/stores/auth';
import { useDepartmentStore } from '@/stores/department';
import DepartmentSwitcher from '@/components/office/DepartmentSwitcher.vue';
import { toggleZen, zen } from '@/composables/useZen';
import type { LiveStatus } from '@/api/types';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const selection = useSelectionStore();
const office = useOffice();
const metrics = useEmployeeMetrics(() => selection.selectedId);
const root = ref<HTMLElement | null>(null);

/** ?standards=1 (from the command palette) opens the standards sheet. */
const standardsOpen = ref(route.query.standards === '1');
watch(
  standardsOpen,
  (o) =>
    !o &&
    route.query.standards &&
    router.replace({ query: { ...route.query, standards: undefined } }),
);

/** ?perf=50 renders N synthetic employees and logs frame time + draw calls. */
const perfCount = computed(() => Number(route.query.perf) || 0);
/** 3D runs on every device with WebGL (quality tier adapts); 2D list only without WebGL. */
const use3D = hasWebGL();
const desktop = useMediaQuery('(min-width: 1024px)');
const teamOpen = ref(false); // mobile bottom sheet

const employees = computed<HudEmployee[]>(() => {
  if (perfCount.value) {
    const statuses: LiveStatus[] = ['WORKING', 'ON_CALL', 'IDLE'];
    return mockEmployees(perfCount.value).map((e, i) => ({
      ...e,
      name: `Perf ${i + 1}`,
      score: (i * 37) % 100,
      status: statuses[i % 3]!,
      trend: 'flat',
    }));
  }
  return (office.data.value?.employees ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    title: e.title,
    team: e.team,
    score: e.score,
    status: liveStatus.get(e.id) ?? e.status,
    desk: e.desk,
    trend: e.trend,
    workload: e.workload,
    departmentId: e.departmentId,
  }));
});

// ----- departments: one office each; the HUD follows the selected one -----
const dept = useDepartmentStore();
const departments = computed(() => office.data.value?.departments ?? []);
watch(
  departments,
  (list) => {
    if (!list.length) return;
    if (
      dept.activeId === undefined ||
      (dept.activeId && !list.some((d) => d.id === dept.activeId))
    ) {
      // Open on the user's own department (or the first one): one office to render, Campus is one click away.
      dept.select(list.find((d) => d.id === auth.user?.departmentId)?.id ?? list[0]!.id);
    } else if (list.length === 1) dept.select(list[0]!.id);
  },
  { immediate: true },
);
const hudOffice = computed(() => {
  const o = office.data.value;
  if (!o) return undefined;
  const d = departments.value.find((x) => x.id === dept.activeId);
  return d ? { ...o, kpis: d.kpis } : o;
});
const hudRevenue = computed(() => {
  const d = departments.value.find((x) => x.id === dept.activeId);
  return d
    ? d.tracksRevenue
    : departments.value.length === 0 || departments.value.some((x) => x.tracksRevenue);
});
const hudEmployees = computed(() =>
  dept.activeId ? employees.value.filter((e) => e.departmentId === dept.activeId) : employees.value,
);
const statusOf = (id: string) => employees.value.find((e) => e.id === id)?.status;
const workloadOf = (id: string) => employees.value.find((e) => e.id === id)?.workload;

watch(employees, (list) => {
  if (selection.selectedId && !list.some((e) => e.id === selection.selectedId))
    selection.select(null);
});
watch(
  () => selection.selectedId,
  (id) => id && (teamOpen.value = false),
);
function onKey(e: KeyboardEvent) {
  if (e.key.toLowerCase() === 'f' && !(e.target instanceof HTMLInputElement))
    sceneActions.focusOffice();
}
/** Z toggles zen mode anywhere on the page; Esc leaves it. */
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key.toLowerCase() === 'z') toggleZen();
  else if (e.key === 'Escape' && zen.value) toggleZen(false);
});
onUnmounted(() => toggleZen(false));
</script>

<template>
  <div ref="root" class="relative h-full overflow-hidden bg-background" @keydown="onKey">
    <OfficeScene
      v-if="use3D"
      :employees="employees"
      :departments="perfCount ? [] : departments"
      :active-department-id="dept.activeId"
      :perf="!!perfCount"
      @select-department="dept.select"
    />

    <!-- ===== Desktop HUD: the office is the hero, widgets float at the edges ===== -->
    <div
      v-if="desktop"
      class="pointer-events-none absolute inset-0 z-10 p-4 pt-[80px] transition-[opacity,visibility] duration-300"
      :class="zen ? 'invisible opacity-0' : ''"
    >
      <div class="flex items-start gap-3">
        <div class="pointer-events-auto w-full max-w-[720px] animate-fade-up">
          <KpiStrip :office="hudOffice" :revenue="hudRevenue" :loading="office.isFetching.value" />
        </div>
        <div class="pointer-events-auto ml-auto flex items-center gap-2">
          <RangeFilter />
          <button
            v-if="auth.can('standards.edit')"
            type="button"
            class="glass flex h-9 items-center gap-2 rounded-xl px-3 text-[13px] font-medium transition-shadow hover:shadow-md"
            data-testid="open-standards"
            @click="standardsOpen = true"
          >
            <SlidersHorizontal class="size-3.5" /> Standards
          </button>
        </div>
      </div>

      <FpsMeter v-if="use3D" class="absolute top-[200px] left-1/2 -translate-x-1/2" />
      <div
        v-if="perfCount"
        class="glass pointer-events-auto mt-3 w-fit rounded-xl px-3 py-1.5 font-mono text-[11px]"
        data-testid="perf-hud"
      >
        {{ perfStats.employees }} employees · {{ perfStats.fps }} fps · {{ perfStats.frameMs }} ms ·
        {{ perfStats.drawCalls }} draw calls
      </div>

      <!-- left: controls -->
      <DepartmentSwitcher
        v-if="departments.length > 1"
        class="pointer-events-auto absolute top-[196px] left-4 animate-fade-up"
        :departments="departments"
        :active-id="dept.activeId"
        campus
        @select="dept.select"
      />
      <div v-if="use3D" class="pointer-events-auto absolute top-[250px] left-4 animate-fade-up">
        <SceneControls :fullscreen-target="root" />
      </div>

      <!-- right: team -->
      <TeamPanel
        class="pointer-events-auto absolute top-[196px] right-4 bottom-4 w-[300px] animate-fade-up transition-opacity duration-300"
        :class="selection.selectedId ? 'pointer-events-none opacity-0' : ''"
        :employees="hudEmployees"
      />

      <!-- bottom: live activity + summary / pipeline -->
      <div
        class="pointer-events-none absolute bottom-4 left-[76px] flex items-end gap-3 transition-[right] duration-300"
        :class="selection.selectedId ? 'right-[500px]' : 'right-[332px]'"
      >
        <LiveActivity
          class="pointer-events-auto hidden w-72 shrink-0 animate-fade-up 2xl:block"
          :employees="hudEmployees"
        />
        <Transition enter-active-class="animate-fade-up" mode="out-in">
          <DealTimeline
            v-if="selection.selectedId"
            key="t"
            class="pointer-events-auto mx-auto w-full max-w-2xl"
            :metrics="metrics.data.value"
            :loading="metrics.isFetching.value"
          />
          <ActivitySummary
            v-else
            key="s"
            class="pointer-events-auto mx-auto w-full max-w-2xl"
            :office="hudOffice"
            :revenue="hudRevenue"
          />
        </Transition>
      </div>
    </div>

    <!-- ===== Mobile / tablet HUD: compact, thumb-reachable ===== -->
    <div
      v-else
      class="pointer-events-none absolute inset-0 z-10 flex flex-col gap-2 p-3 pt-[68px] pb-[84px] transition-[opacity,visibility] duration-300"
      :class="zen ? 'invisible opacity-0' : ''"
    >
      <KpiStrip
        scroll
        class="pointer-events-auto"
        :office="hudOffice"
        :revenue="hudRevenue"
        :loading="office.isFetching.value"
      />
      <div class="pointer-events-auto flex items-center gap-2">
        <RangeFilter />
        <button
          v-if="auth.can('standards.edit')"
          type="button"
          class="glass grid size-9 place-items-center rounded-xl"
          aria-label="Standards"
          data-testid="open-standards"
          @click="standardsOpen = true"
        >
          <SlidersHorizontal class="size-4" />
        </button>
      </div>
      <DepartmentSwitcher
        v-if="departments.length > 1"
        class="pointer-events-auto w-fit max-w-full"
        :departments="departments"
        :active-id="dept.activeId"
        campus
        @select="dept.select"
      />
      <TeamPanel
        v-if="!use3D"
        class="pointer-events-auto min-h-0 flex-1"
        :employees="hudEmployees"
      />

      <template v-if="use3D">
        <SceneControls
          class="pointer-events-auto mt-auto self-center"
          orientation="horizontal"
          :fullscreen-target="root"
        />
        <!-- team bottom sheet -->
        <div class="pointer-events-auto">
          <button
            v-if="!teamOpen"
            type="button"
            class="glass flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-[13px] font-medium"
            :aria-expanded="teamOpen"
            @click="teamOpen = true"
          >
            <Users class="size-4" /> Team · {{ employees.length }}
            <ChevronUp class="ml-auto size-4 text-muted-foreground" />
          </button>
          <div v-else class="fixed inset-x-3 bottom-[84px] z-20 flex h-[60dvh] flex-col">
            <button
              type="button"
              class="mx-auto mb-1 h-1.5 w-10 rounded-full bg-foreground/20"
              aria-label="Close team"
              @click="teamOpen = false"
            />
            <TeamPanel class="min-h-0 flex-1" :employees="hudEmployees" />
          </div>
        </div>
      </template>
    </div>

    <!-- Zen mode: only the office. One quiet pill to get back. -->
    <Transition
      enter-active-class="animate-fade-up"
      leave-active-class="transition-opacity duration-200"
      leave-to-class="opacity-0"
    >
      <button
        v-if="zen"
        type="button"
        class="glass absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        data-testid="exit-zen"
        @click="toggleZen(false)"
      >
        <Minimize class="size-3.5" /> Exit zen mode
        <kbd class="rounded border bg-surface/70 px-1.5 font-sans text-[10px]">Esc</kbd>
      </button>
    </Transition>

    <EmployeePanel :status-of="statusOf" :workload-of="workloadOf" />
    <StandardsSheet v-if="auth.can('standards.edit')" v-model:open="standardsOpen" />
  </div>
</template>
