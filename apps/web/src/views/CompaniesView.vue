<script setup lang="ts">
import { computed, ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { Building2, Globe } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import PageHeader from '@/components/app/PageHeader.vue';
import SearchInput from '@/components/app/SearchInput.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import { useCompanies } from '@/composables/queries';
import { initials, tintFor } from '@/lib/format';

const q = ref('');
const dq = refDebounced(q, 250);
const companies = useCompanies(dq);
const industry = ref('All');
const industries = computed(() =>
  ['All', ...new Set((companies.data.value ?? []).map((c) => c.industry))].sort(),
);
const rows = computed(() =>
  (companies.data.value ?? []).filter(
    (c) => industry.value === 'All' || c.industry === industry.value,
  ),
);
</script>

<template>
  <div>
    <PageHeader
      eyebrow="CRM"
      title="Companies"
      :description="`${companies.data.value?.length ?? '…'} accounts.`"
    >
      <SearchInput v-model="q" placeholder="Search companies" label="Search companies" />
    </PageHeader>
    <div class="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Industry">
      <button
        v-for="i in industries"
        :key="i"
        type="button"
        role="tab"
        :aria-selected="industry === i"
        class="rounded-full px-3 py-1 text-[12px] font-medium ring-1 transition-colors"
        :class="
          industry === i
            ? 'bg-foreground text-background ring-foreground'
            : 'bg-surface text-muted-foreground ring-border hover:text-foreground'
        "
        @click="industry = i"
      >
        {{ i }}
      </button>
    </div>
    <div
      v-if="companies.isLoading.value"
      class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      <Skeleton v-for="i in 8" :key="i" class="h-28 rounded-xl" />
    </div>
    <EmptyState
      v-else-if="!rows.length"
      :icon="Building2"
      title="No companies found"
      description="Try another search or industry."
    />
    <ul v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <li v-for="c in rows" :key="c.id">
        <RouterLink
          :to="`/crm/companies/${c.id}`"
          class="surface lift flex h-full flex-col gap-3 rounded-xl p-4"
        >
          <div class="flex items-center gap-3">
            <span
              class="grid size-10 place-items-center rounded-xl text-[12px] font-semibold text-white"
              :style="{ background: tintFor(c.id) }"
              >{{ initials(c.name) }}</span
            >
            <div class="min-w-0">
              <p class="truncate font-semibold">{{ c.name }}</p>
              <p class="text-[12px] text-muted-foreground">{{ c.industry }}</p>
            </div>
          </div>
          <p
            v-if="c.website"
            class="mt-auto flex items-center gap-1.5 truncate text-[12px] text-muted-foreground"
          >
            <Globe class="size-3" />{{ c.website.replace(/^https?:\/\//, '') }}
          </p>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
