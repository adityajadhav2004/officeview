<script setup lang="ts">
import PageHeader from '@/components/app/PageHeader.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import RangeFilter from '@/components/office/RangeFilter.vue';
import PersonDashboard from '@/components/people/PersonDashboard.vue';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <PageHeader
      eyebrow="Personal"
      title="My dashboard"
      description="Your score comes only from CRM outcomes and activity. No keystroke, screen or webcam tracking."
    >
      <RangeFilter :glass="false" />
    </PageHeader>
    <PersonDashboard v-if="auth.user?.employeeId" :employee-id="auth.user.employeeId" />
    <EmptyState
      v-else
      title="No personal dashboard"
      description="Your account is not linked to an employee record."
    />
  </div>
</template>
