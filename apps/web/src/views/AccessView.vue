<script setup lang="ts">
import { computed, ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { Building2, Plus, Users } from '@lucide/vue';
import { Button } from '@/components/ui/button';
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
import UserAccessSheet from '@/components/access/UserAccessSheet.vue';
import NewUserDialog from '@/components/access/NewUserDialog.vue';
import NewDepartmentDialog from '@/components/access/NewDepartmentDialog.vue';
import { ROLE_LABEL, SCOPE_META } from '@/components/access/access';
import { useDepartments, useUsers } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';
import { PERMISSION_KEYS } from '@officeview/shared';
import type { UserAccess } from '@/api/types';

const auth = useAuthStore();
const users = useUsers();
const departments = useDepartments();
const tab = ref<'people' | 'departments'>('people');
const q = ref('');
const dq = refDebounced(q, 150);
const dept = ref('all');
const rows = computed(() =>
  (users.data.value ?? []).filter(
    (u) =>
      (dept.value === 'all' || u.departmentId === dept.value) &&
      `${u.name} ${u.email}`.toLowerCase().includes(dq.value.toLowerCase()),
  ),
);
const editing = ref<UserAccess | null>(null);
const newUser = ref(false);
const newDept = ref(false);
</script>

<template>
  <div>
    <PageHeader
      eyebrow="Settings"
      title="Access"
      description="Who can see what. Changes apply on the person's next request — no re-login needed. Every change is audit-logged."
    >
      <Button v-if="tab === 'people'" data-testid="new-user" @click="newUser = true"
        ><Plus class="size-4" /> New user</Button
      >
      <Button v-else-if="auth.can('departments.manage')" @click="newDept = true"
        ><Plus class="size-4" /> New department</Button
      >
    </PageHeader>

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <div class="inline-flex rounded-lg bg-surface-muted p-1 ring-1 ring-border" role="tablist">
        <button
          v-for="t in [
            { id: 'people', label: 'People', icon: Users },
            { id: 'departments', label: 'Departments', icon: Building2 },
          ] as const"
          :key="t.id"
          type="button"
          role="tab"
          :aria-selected="tab === t.id"
          class="flex items-center gap-1.5 rounded-md px-3 py-1 text-[12px] font-medium transition-all"
          :class="
            tab === t.id
              ? 'bg-surface text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          "
          @click="tab = t.id"
        >
          <component :is="t.icon" class="size-3.5" />{{ t.label }}
        </button>
      </div>
      <template v-if="tab === 'people'">
        <SearchInput v-model="q" placeholder="Search people" label="Search people" />
        <div class="flex gap-1">
          <button
            v-for="d in [{ id: 'all', name: 'All', color: '' }, ...(departments.data.value ?? [])]"
            :key="d.id"
            type="button"
            class="flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ring-1 transition-colors"
            :class="
              dept === d.id
                ? 'bg-foreground text-background ring-foreground'
                : 'bg-surface text-muted-foreground ring-border hover:text-foreground'
            "
            @click="dept = d.id"
          >
            <span v-if="d.color" class="size-2 rounded-full" :style="{ background: d.color }" />{{
              d.name
            }}
          </button>
        </div>
      </template>
    </div>

    <!-- People -->
    <div v-if="tab === 'people'" class="surface overflow-hidden rounded-xl">
      <div v-if="users.isLoading.value" class="space-y-2 p-4">
        <Skeleton v-for="i in 8" :key="i" class="h-12" />
      </div>
      <EmptyState v-else-if="!rows.length" :icon="Users" title="No people match" />
      <Table v-else>
        <TableHeader>
          <TableRow class="bg-surface-muted/60 hover:bg-surface-muted/60">
            <TableHead class="pl-4">Person</TableHead><TableHead>Role</TableHead
            ><TableHead>Department</TableHead><TableHead>Can see</TableHead
            ><TableHead class="pr-4">Permissions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="u in rows"
            :key="u.id"
            class="cursor-pointer"
            :data-testid="`user-row-${u.email}`"
            tabindex="0"
            @click="editing = u"
            @keydown.enter="editing = u"
          >
            <TableCell class="pl-4">
              <div class="flex items-center gap-3">
                <PersonAvatar :id="u.employeeId" :name="u.name" size="md" />
                <div class="min-w-0">
                  <p class="font-medium">
                    {{ u.name }}
                    <span
                      v-if="u.disabled"
                      class="ml-1 rounded bg-danger/12 px-1 text-[10px] font-medium text-danger-ink"
                      >blocked</span
                    >
                  </p>
                  <p class="truncate text-[12px] text-muted-foreground">{{ u.email }}</p>
                </div>
              </div>
            </TableCell>
            <TableCell
              ><span
                class="rounded-md bg-surface-muted px-2 py-0.5 text-[12px] font-medium ring-1 ring-border"
                >{{ ROLE_LABEL[u.role] }}</span
              ></TableCell
            >
            <TableCell class="text-muted-foreground">{{ u.departmentName ?? '—' }}</TableCell>
            <TableCell>
              <span class="flex items-center gap-1.5 text-[13px]">
                <component
                  :is="SCOPE_META[u.effectiveScope].icon"
                  class="size-3.5 text-muted-foreground"
                />{{ SCOPE_META[u.effectiveScope].label }}
                <span
                  v-if="u.scope"
                  class="rounded bg-lavender px-1 text-[10px] font-medium text-lavender-foreground"
                  >custom</span
                >
              </span>
            </TableCell>
            <TableCell class="pr-4">
              <span class="tabular text-[13px]">{{ u.effectivePermissions.length }}</span>
              <span class="text-[12px] text-muted-foreground">
                of {{ PERMISSION_KEYS.length }}</span
              >
              <span
                v-if="u.permissions"
                class="ml-1 rounded bg-lavender px-1 text-[10px] font-medium text-lavender-foreground"
                >custom</span
              >
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <!-- Departments -->
    <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="d in departments.data.value" :key="d.id" class="surface rounded-xl p-4">
        <div class="flex items-center gap-3">
          <span
            class="grid size-10 place-items-center rounded-xl text-white"
            :style="{ background: d.color }"
            ><Building2 class="size-5"
          /></span>
          <div>
            <p class="font-semibold">{{ d.name }}</p>
            <p class="text-[12px] text-muted-foreground">
              {{ d.headcount }} people ·
              {{ d.tracksRevenue ? 'scored on revenue' : 'scored on follow-up + response' }}
            </p>
          </div>
        </div>
      </div>
      <button
        v-if="auth.can('departments.manage')"
        type="button"
        class="flex min-h-[76px] items-center justify-center gap-2 rounded-xl border-2 border-dashed text-[13px] font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"
        @click="newDept = true"
      >
        <Plus class="size-4" /> New department
      </button>
    </div>

    <UserAccessSheet :user="editing" @close="editing = null" />
    <NewUserDialog v-model:open="newUser" />
    <NewDepartmentDialog v-model:open="newDept" />
  </div>
</template>
