<script setup lang="ts">
import { ShieldCheck } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import PageHeader from '@/components/app/PageHeader.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useAuditLogs } from '@/composables/queries';
import { relative } from '@/lib/format';

const logs = useAuditLogs();
const ACTIONS: Record<string, string> = { VIEW_ANALYSIS: 'viewed the AI analysis of' };
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <PageHeader
      eyebrow="Governance"
      title="Audit log"
      description="Every view of another person's performance analysis is recorded here and cannot be edited."
    />
    <div v-if="logs.isLoading.value" class="space-y-2">
      <Skeleton v-for="i in 6" :key="i" class="h-14 rounded-xl" />
    </div>
    <div v-else class="surface overflow-hidden rounded-xl">
      <EmptyState
        v-if="!logs.data.value?.length"
        :icon="ShieldCheck"
        title="No entries yet"
        description="Views of performance analyses will appear here."
      />
      <ol v-else class="divide-y">
        <li v-for="l in logs.data.value" :key="l.id" class="flex items-center gap-3 px-4 py-3">
          <PersonAvatar :name="l.actorName" size="sm" />
          <p class="min-w-0 flex-1 text-[13px]">
            <span class="font-medium">{{ l.actorName }}</span>
            <span class="text-muted-foreground">
              {{ ACTIONS[l.action] ?? l.action.toLowerCase() }}
            </span>
            <span class="font-medium">{{ l.targetName ?? '—' }}</span>
          </p>
          <time
            class="text-[12px] whitespace-nowrap text-muted-foreground"
            :title="new Date(l.createdAt).toLocaleString()"
            >{{ relative(l.createdAt) }}</time
          >
        </li>
      </ol>
    </div>
  </div>
</template>
