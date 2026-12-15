<script setup lang="ts">
import { ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { Mail, Phone, Users } from '@lucide/vue';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/app/PageHeader.vue';
import SearchInput from '@/components/app/SearchInput.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useContacts } from '@/composables/queries';
import { relative } from '@/lib/format';

const q = ref('');
const dq = refDebounced(q, 250);
const contacts = useContacts(() => ({ q: dq.value || undefined }));
</script>

<template>
  <div>
    <PageHeader
      eyebrow="CRM"
      title="Contacts"
      :description="`${contacts.data.value?.length ?? '…'} people across your accounts.`"
    >
      <SearchInput v-model="q" placeholder="Search by name" label="Search contacts" />
    </PageHeader>
    <div class="surface overflow-hidden rounded-xl">
      <div v-if="contacts.isLoading.value" class="space-y-2 p-4">
        <Skeleton v-for="i in 8" :key="i" class="h-10" />
      </div>
      <EmptyState
        v-else-if="!contacts.data.value?.length"
        :icon="Users"
        title="No contacts found"
        description="Try a different search."
      />
      <Table v-else>
        <TableHeader>
          <TableRow class="bg-surface-muted/60 hover:bg-surface-muted/60">
            <TableHead class="pl-4">Name</TableHead><TableHead>Company</TableHead
            ><TableHead class="hidden md:table-cell">Phone</TableHead
            ><TableHead class="pr-4 text-right">Last contacted</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="c in contacts.data.value" :key="c.id" class="group">
            <TableCell class="pl-4">
              <div class="flex items-center gap-3">
                <PersonAvatar :id="c.id" :name="c.name" size="md" />
                <div class="min-w-0">
                  <p class="font-medium">{{ c.name }}</p>
                  <a
                    :href="`mailto:${c.email}`"
                    class="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground"
                    ><Mail class="size-3" />{{ c.email }}</a
                  >
                </div>
              </div>
            </TableCell>
            <TableCell>
              <RouterLink
                v-if="c.company"
                :to="`/crm/companies/${c.companyId}`"
                class="rounded-md bg-surface-muted px-2 py-1 text-[12px] font-medium ring-1 ring-border hover:bg-accent"
                >{{ c.company.name }}</RouterLink
              >
            </TableCell>
            <TableCell class="hidden text-muted-foreground md:table-cell"
              ><span class="flex items-center gap-1.5"
                ><Phone class="size-3" />{{ c.phone ?? '—' }}</span
              ></TableCell
            >
            <TableCell class="pr-4 text-right text-muted-foreground">{{
              relative(c.lastContactedAt)
            }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>
