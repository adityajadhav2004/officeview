<script setup lang="ts">
import { ArrowLeft, Briefcase } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import PageHeader from '@/components/app/PageHeader.vue';
import RangeFilter from '@/components/office/RangeFilter.vue';
import PersonDashboard from '@/components/people/PersonDashboard.vue';

defineProps<{ id: string }>();
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <RouterLink
      to="/office"
      class="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      ><ArrowLeft class="size-3.5" /> Office</RouterLink
    >
    <PageHeader
      eyebrow="People"
      title="Profile"
      description="Performance against the standards for the selected range."
    >
      <RangeFilter :glass="false" />
      <Button variant="outline" as-child
        ><RouterLink :to="`/crm/deals?owner=${id}`"
          ><Briefcase class="size-4" /> Deals</RouterLink
        ></Button
      >
    </PageHeader>
    <PersonDashboard :key="id" :employee-id="id" />
  </div>
</template>
