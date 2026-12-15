<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeft, Briefcase, Globe, Users } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import SectionCard from '@/components/app/SectionCard.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useCompany, useContacts, useDeals } from '@/composables/queries';
import { compactMoney, initials, relative, STAGE_META, stageLabel, tintFor } from '@/lib/format';

const props = defineProps<{ id: string }>();
const company = useCompany(() => props.id);
const contacts = useContacts(() => ({ companyId: props.id }));
const deals = useDeals(() => ({ companyId: props.id }));
const stats = computed(() => {
  const d = deals.data.value ?? [];
  return [
    {
      label: 'Won',
      value: compactMoney(d.filter((x) => x.stage === 'WON').reduce((s, x) => s + x.value, 0)),
    },
    {
      label: 'Open pipeline',
      value: compactMoney(
        d.filter((x) => x.stage !== 'WON' && x.stage !== 'LOST').reduce((s, x) => s + x.value, 0),
      ),
    },
    { label: 'Deals', value: String(d.length) },
    { label: 'Contacts', value: String(contacts.data.value?.length ?? 0) },
  ];
});
</script>

<template>
  <div class="space-y-4">
    <RouterLink
      to="/crm/companies"
      class="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      ><ArrowLeft class="size-3.5" /> Companies</RouterLink
    >
    <Skeleton v-if="company.isLoading.value" class="h-32 rounded-xl" />
    <EmptyState
      v-else-if="!company.data.value"
      title="Company not found"
      description="It may have been deleted."
    />
    <section v-else class="surface rounded-xl p-5">
      <div class="flex flex-wrap items-center gap-4">
        <span
          class="grid size-14 place-items-center rounded-2xl text-lg font-semibold text-white"
          :style="{ background: tintFor(company.data.value.id) }"
          >{{ initials(company.data.value.name) }}</span
        >
        <div class="min-w-0">
          <h1 class="text-[22px] font-semibold">{{ company.data.value.name }}</h1>
          <p class="flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
            <span>{{ company.data.value.industry }}</span>
            <a
              v-if="company.data.value.website"
              :href="company.data.value.website"
              target="_blank"
              rel="noopener"
              class="flex items-center gap-1 hover:text-foreground"
              ><Globe class="size-3" />{{
                company.data.value.website.replace(/^https?:\/\//, '')
              }}</a
            >
          </p>
        </div>
      </div>
      <dl class="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        <div v-for="s in stats" :key="s.label" class="rounded-xl bg-surface-muted px-4 py-3">
          <dt class="text-[12px] text-muted-foreground">{{ s.label }}</dt>
          <dd class="tabular text-[18px] font-semibold">{{ s.value }}</dd>
        </div>
      </dl>
    </section>

    <div class="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Contacts" flush>
        <EmptyState v-if="!contacts.data.value?.length" :icon="Users" title="No contacts" />
        <ul v-else class="divide-y">
          <li
            v-for="c in contacts.data.value"
            :key="c.id"
            class="flex items-center gap-3 px-4 py-2.5"
          >
            <PersonAvatar :id="c.id" :name="c.name" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="text-[13px] font-medium">{{ c.name }}</p>
              <p class="truncate text-[12px] text-muted-foreground">{{ c.email }}</p>
            </div>
            <span class="text-[12px] text-muted-foreground">{{ relative(c.lastContactedAt) }}</span>
          </li>
        </ul>
      </SectionCard>
      <SectionCard title="Deals" flush>
        <EmptyState
          v-if="!deals.data.value?.length"
          :icon="Briefcase"
          title="No deals you can see"
        />
        <ul v-else class="divide-y">
          <li v-for="d in deals.data.value" :key="d.id">
            <RouterLink
              :to="`/crm/deals?deal=${d.id}`"
              class="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-muted/60"
            >
              <span class="size-2 rounded-full" :class="STAGE_META[d.stage].dot" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13px] font-medium">{{ d.title }}</p>
                <p class="text-[12px] text-muted-foreground">
                  {{ stageLabel(d.stage) }} · {{ d.owner?.user?.name }}
                </p>
              </div>
              <span class="tabular text-[13px] font-semibold">{{ compactMoney(d.value) }}</span>
            </RouterLink>
          </li>
        </ul>
      </SectionCard>
    </div>
  </div>
</template>
