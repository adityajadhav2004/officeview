<script setup lang="ts">
import { CalendarCheck, Mail, Phone, SquareCheck, Inbox } from '@lucide/vue';
import EmptyState from '@/components/app/EmptyState.vue';
import type { EmployeeMetrics } from '@/api/types';
import { relative } from '@/lib/format';

defineProps<{ items: EmployeeMetrics['recentActivities'] }>();
const ICON = { CALL: Phone, EMAIL: Mail, MEETING: CalendarCheck, TASK: SquareCheck } as const;
</script>

<template>
  <EmptyState
    v-if="!items.length"
    :icon="Inbox"
    title="No activity"
    description="Nothing was logged in this range."
  />
  <ol
    v-else
    class="relative space-y-0.5 before:absolute before:top-3 before:bottom-3 before:left-[15px] before:w-px before:bg-border"
    aria-label="Recent activity"
  >
    <li
      v-for="a in items"
      :key="a.id"
      class="relative flex items-start gap-3 rounded-lg px-1 py-1.5"
    >
      <span
        class="relative z-10 grid size-[30px] shrink-0 place-items-center rounded-full bg-surface ring-1 ring-border"
        ><component :is="ICON[a.type]" class="size-3.5 text-muted-foreground"
      /></span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-[13px]">{{ a.outcome }}</p>
        <p class="truncate text-[11px] text-muted-foreground">
          {{ a.type.toLowerCase() }}<template v-if="a.contactName"> · {{ a.contactName }}</template
          ><template v-if="a.dealTitle"> · {{ a.dealTitle }}</template>
        </p>
      </div>
      <time class="shrink-0 text-[11px] text-muted-foreground">{{ relative(a.occurredAt) }}</time>
    </li>
  </ol>
</template>
