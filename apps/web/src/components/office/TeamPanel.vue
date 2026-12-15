<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search, Users } from '@lucide/vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import StatusDot from '@/components/app/StatusDot.vue';
import type { HudEmployee } from './types';
import { useSelectionStore } from '@/stores/selection';
import { bandClass, TONE_DOT, WORKLOAD_META } from '@/lib/format';
import type { LiveStatus } from '@/api/types';

const props = defineProps<{ employees: HudEmployee[] }>();
const selection = useSelectionStore();
type Filter = 'all' | 'available' | 'working' | 'idle' | 'busy';
const filter = ref<Filter>('all');
const q = ref('');

/** Available = anyone not busy on a call. */
const MATCH: Record<Filter, (s: LiveStatus) => boolean> = {
  all: () => true,
  available: (s) => s !== 'ON_CALL',
  working: (s) => s === 'WORKING' || s === 'DEAL_WON',
  idle: (s) => s === 'IDLE',
  busy: (s) => s === 'ON_CALL',
};
const counts = computed(() => ({
  working: props.employees.filter((e) => MATCH.working(e.status)).length,
  busy: props.employees.filter((e) => MATCH.busy(e.status)).length,
  idle: props.employees.filter((e) => MATCH.idle(e.status)).length,
}));
const total = computed(() => Math.max(props.employees.length, 1));
const rows = computed(() =>
  props.employees
    .filter(
      (e) => MATCH[filter.value](e.status) && e.name.toLowerCase().includes(q.value.toLowerCase()),
    )
    .sort((a, b) => b.score - a.score),
);
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'available', label: 'Available' },
  { id: 'working', label: 'Working' },
  { id: 'idle', label: 'Idle' },
  { id: 'busy', label: 'Busy' },
];
</script>

<template>
  <section class="glass flex min-h-0 flex-col rounded-2xl" aria-label="Team">
    <header class="space-y-3 px-4 pt-4 pb-3">
      <div class="flex items-center justify-between">
        <h2 class="text-[13px] font-semibold">Team</h2>
        <span class="tabular text-[12px] text-muted-foreground">{{ employees.length }} people</span>
      </div>
      <div
        class="flex h-1.5 overflow-hidden rounded-full bg-border"
        role="img"
        :aria-label="`${counts.working} working, ${counts.busy} busy, ${counts.idle} idle`"
      >
        <span
          class="bg-available transition-all duration-500"
          :style="{ width: `${(counts.working / total) * 100}%` }"
        />
        <span
          class="bg-busy transition-all duration-500"
          :style="{ width: `${(counts.busy / total) * 100}%` }"
        />
        <span
          class="bg-inactive transition-all duration-500"
          :style="{ width: `${(counts.idle / total) * 100}%` }"
        />
      </div>
      <div class="flex gap-3 text-[11px] text-muted-foreground">
        <span class="flex items-center gap-1"
          ><span class="size-1.5 rounded-full" :class="TONE_DOT.available" />{{
            counts.working
          }}
          working</span
        >
        <span class="flex items-center gap-1"
          ><span class="size-1.5 rounded-full" :class="TONE_DOT.busy" />{{ counts.busy }} busy</span
        >
        <span class="flex items-center gap-1"
          ><span class="size-1.5 rounded-full" :class="TONE_DOT.inactive" />{{
            counts.idle
          }}
          idle</span
        >
      </div>
      <label
        class="flex items-center gap-2 rounded-lg bg-surface/70 px-2.5 ring-1 ring-border/70 focus-within:ring-ring"
      >
        <Search class="size-3.5 text-muted-foreground" />
        <input
          v-model="q"
          type="search"
          placeholder="Find a person"
          aria-label="Filter team"
          class="h-8 w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        />
      </label>
      <div
        class="-mx-1 flex gap-0.5 overflow-x-auto px-1"
        role="tablist"
        aria-label="Availability filter"
      >
        <button
          v-for="f in FILTERS"
          :key="f.id"
          type="button"
          role="tab"
          :aria-selected="filter === f.id"
          class="shrink-0 rounded-md px-2 py-1 text-[12px] font-medium transition-colors"
          :class="
            filter === f.id
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:bg-surface/70'
          "
          @click="filter = f.id"
        >
          {{ f.label }}
        </button>
      </div>
    </header>
    <EmptyState
      v-if="!rows.length"
      :icon="Users"
      title="Nobody here"
      description="No one matches this filter."
    />
    <ul v-else class="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2" aria-label="Employees">
      <li v-for="e in rows" :key="e.id">
        <button
          type="button"
          class="group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface/80"
          :class="selection.selectedId === e.id ? 'bg-surface shadow-sm ring-1 ring-border' : ''"
          :aria-pressed="selection.selectedId === e.id"
          :data-testid="`team-row-${e.name}`"
          @click="selection.select(e.id)"
          @mouseenter="selection.hover(e.id)"
          @mouseleave="selection.hover(null)"
          @focus="selection.hover(e.id)"
          @blur="selection.hover(null)"
        >
          <PersonAvatar :id="e.id" :name="e.name" size="sm" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13px] font-medium">{{ e.name }}</span>
            <span class="flex items-center gap-2">
              <StatusDot :status="e.status" label />
              <span
                v-if="e.workload"
                class="rounded px-1 text-[10px] font-medium"
                :class="WORKLOAD_META[e.workload.level].cls"
                :title="`${e.workload.openDeals} open deals · ${e.workload.openTasks} open tasks`"
                >{{ WORKLOAD_META[e.workload.level].label }}</span
              >
            </span>
          </span>
          <span
            class="tabular min-w-9 rounded-full px-2 py-0.5 text-center text-[12px] font-semibold ring-1"
            :class="bandClass(e.score)"
            :aria-label="`score ${e.score}, trend ${e.trend}`"
            >{{ e.score }}</span
          >
        </button>
      </li>
    </ul>
  </section>
</template>
