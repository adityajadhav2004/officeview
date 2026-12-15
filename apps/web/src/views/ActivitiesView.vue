<script setup lang="ts">
import { computed, ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { Activity as ActivityIcon, CalendarCheck, Mail, Phone, SquareCheck } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import PageHeader from '@/components/app/PageHeader.vue';
import SearchInput from '@/components/app/SearchInput.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useActivities } from '@/composables/queries';
import type { Activity } from '@/api/types';

const q = ref('');
const dq = refDebounced(q, 250);
const activities = useActivities(dq);
const type = ref<'ALL' | Activity['type']>('ALL');
const TYPES = [
  { id: 'ALL', label: 'All' },
  { id: 'CALL', label: 'Calls' },
  { id: 'EMAIL', label: 'Emails' },
  { id: 'MEETING', label: 'Meetings' },
  { id: 'TASK', label: 'Tasks' },
] as const;
const ICON = { CALL: Phone, EMAIL: Mail, MEETING: CalendarCheck, TASK: SquareCheck } as const;

const groups = computed(() => {
  const rows = (activities.data.value ?? []).filter(
    (a) => type.value === 'ALL' || a.type === type.value,
  );
  const fmt = (d: Date) => {
    const today = new Date();
    const y = new Date(today.getTime() - 86_400_000);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  };
  const map = new Map<string, Activity[]>();
  for (const a of rows) {
    const k = fmt(new Date(a.occurredAt));
    map.set(k, [...(map.get(k) ?? []), a]);
  }
  return [...map.entries()];
});
const time = (d: string) =>
  new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
</script>

<template>
  <div>
    <PageHeader
      eyebrow="CRM"
      title="Activity"
      description="Every call, email, meeting and task, newest first."
    >
      <SearchInput v-model="q" placeholder="Search outcomes" label="Search activity" />
    </PageHeader>
    <div
      class="mb-4 inline-flex rounded-lg bg-surface-muted p-1 ring-1 ring-border"
      role="tablist"
      aria-label="Activity type"
    >
      <button
        v-for="t in TYPES"
        :key="t.id"
        type="button"
        role="tab"
        :aria-selected="type === t.id"
        class="rounded-md px-3 py-1 text-[12px] font-medium transition-all"
        :class="
          type === t.id
            ? 'bg-surface text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        "
        @click="type = t.id"
      >
        {{ t.label }}
      </button>
    </div>
    <div v-if="activities.isLoading.value" class="space-y-2">
      <Skeleton v-for="i in 8" :key="i" class="h-14 rounded-xl" />
    </div>
    <EmptyState
      v-else-if="!groups.length"
      :icon="ActivityIcon"
      title="No activity"
      description="Nothing matches these filters."
    />
    <div v-else class="space-y-6">
      <section v-for="[day, items] in groups" :key="day">
        <h2 class="eyebrow sticky top-16 z-10 mb-2 bg-background/90 py-1 backdrop-blur">
          {{ day }}
        </h2>
        <ol class="surface divide-y overflow-hidden rounded-xl">
          <li v-for="a in items" :key="a.id" class="flex items-center gap-3 px-4 py-3">
            <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-muted"
              ><component :is="ICON[a.type]" class="size-4 text-muted-foreground"
            /></span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13px] font-medium">{{ a.outcome }}</p>
              <p class="truncate text-[12px] text-muted-foreground">
                {{ a.type.toLowerCase()
                }}<template v-if="a.contact"> with {{ a.contact.name }}</template
                ><template v-if="a.deal"> · {{ a.deal.title }}</template>
              </p>
            </div>
            <span
              v-if="a.responseTimeMinutes !== null"
              class="tabular hidden rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-muted-foreground sm:inline"
              >replied in {{ a.responseTimeMinutes }}m</span
            >
            <span class="hidden items-center gap-1.5 text-[12px] text-muted-foreground md:flex">
              <PersonAvatar :id="a.employeeId" :name="a.employee?.user?.name ?? '?'" size="xs" />{{
                a.employee?.user?.name
              }}
            </span>
            <time class="tabular w-16 text-right text-[12px] text-muted-foreground">{{
              time(a.occurredAt)
            }}</time>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
