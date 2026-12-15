<script setup lang="ts">
import { computed, ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { Check, CircleCheckBig, Plus, RotateCcw, ShieldCheck, UserRound } from '@lucide/vue';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import PageHeader from '@/components/app/PageHeader.vue';
import SearchInput from '@/components/app/SearchInput.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import TaskDialog from '@/components/tasks/TaskDialog.vue';
import { useReviewTask, useTasks, useToggleTask } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';
import type { Task } from '@/api/types';
import { relative, shortDate } from '@/lib/format';

const auth = useAuthStore();
const tasks = useTasks();
const toggle = useToggleTask();
const review = useReviewTask();
const newTask = ref(false);
const q = ref('');
const dq = refDebounced(q, 150);

type Status = 'open' | 'overdue' | 'awaiting' | 'completed';
type View = 'all' | 'mine' | 'created' | 'check';
const status = ref<Status>('open');
const view = ref<View>('all');

const me = computed(() => auth.user?.employeeId ?? null);
type TaskState = Exclude<Status, 'completed'> | 'verified' | 'done';
const statusOf = (t: Task): TaskState => {
  if (!t.doneAt) return new Date(t.dueAt) < new Date() ? 'overdue' : 'open';
  if (t.checkerId && !t.verifiedAt) return 'awaiting';
  return t.verifiedAt ? 'verified' : 'done';
};
const STATUS_PILL = {
  open: { label: 'Open', cls: 'bg-surface-muted text-muted-foreground ring-border' },
  overdue: { label: 'Overdue', cls: 'bg-danger/12 text-danger-ink ring-danger/25' },
  awaiting: { label: 'Awaiting check', cls: 'bg-warning/18 text-warning-ink ring-warning/30' },
  verified: { label: 'Verified', cls: 'bg-success/12 text-success-ink ring-success/25' },
  done: { label: 'Done', cls: 'bg-success/12 text-success-ink ring-success/25' },
} as const;

const inView = computed(() =>
  (tasks.data.value ?? []).filter((t) => {
    if (view.value === 'mine') return t.employeeId === me.value;
    if (view.value === 'created') return t.createdById === auth.user?.id;
    if (view.value === 'check') return !!me.value && t.checkerId === me.value;
    return true;
  }),
);
const counts = computed(() => {
  const c = { open: 0, overdue: 0, awaiting: 0, completed: 0 };
  for (const t of inView.value) {
    const s = statusOf(t);
    if (s === 'verified' || s === 'done') c.completed++;
    else c[s]++;
  }
  return c;
});
const toCheck = computed(
  () =>
    (tasks.data.value ?? []).filter((t) => t.checkerId === me.value && statusOf(t) === 'awaiting')
      .length,
);
const rows = computed(() =>
  inView.value
    .filter((t) => {
      const s = statusOf(t);
      const bucket = s === 'verified' || s === 'done' ? 'completed' : s;
      return bucket === status.value && t.title.toLowerCase().includes(dq.value.toLowerCase());
    })
    .sort((a, b) =>
      status.value === 'completed'
        ? +new Date(b.doneAt!) - +new Date(a.doneAt!)
        : +new Date(a.dueAt) - +new Date(b.dueAt),
    )
    .slice(0, 200),
);
const canReview = (t: Task) =>
  statusOf(t) === 'awaiting' && (t.checkerId === me.value || auth.user?.scope === 'ALL');
const canComplete = (t: Task) => t.employeeId === me.value || auth.user?.scope !== 'OWN';

const VIEWS: { id: View; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Assigned to me' },
  { id: 'created', label: 'Created by me' },
  { id: 'check', label: 'To check' },
];
const STATUSES: { id: Status; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'awaiting', label: 'Awaiting check' },
  { id: 'completed', label: 'Completed' },
];
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <PageHeader
      eyebrow="CRM"
      title="Tasks"
      description="Who it's for, who asked, who signs it off. Follow-ups done on time count toward the follow-up standard."
    >
      <SearchInput v-model="q" placeholder="Search tasks" label="Search tasks" />
      <Button data-testid="new-task" @click="newTask = true"
        ><Plus class="size-4" /> New task</Button
      >
    </PageHeader>

    <!-- Status summary -->
    <div class="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4" role="tablist" aria-label="Task status">
      <button
        v-for="s in STATUSES"
        :key="s.id"
        type="button"
        role="tab"
        :aria-selected="status === s.id"
        class="surface lift rounded-xl px-4 py-3 text-left transition-all"
        :class="status === s.id ? 'ring-2 ring-primary/50' : ''"
        @click="status = s.id"
      >
        <p class="text-[12px] text-muted-foreground">{{ s.label }}</p>
        <p
          class="tabular text-[22px] font-semibold"
          :class="
            s.id === 'overdue' && counts.overdue
              ? 'text-danger-ink'
              : s.id === 'awaiting' && counts.awaiting
                ? 'text-warning-ink'
                : ''
          "
        >
          {{ counts[s.id] }}
        </p>
      </button>
    </div>

    <div
      class="mb-3 inline-flex rounded-lg bg-surface-muted p-1 ring-1 ring-border"
      role="tablist"
      aria-label="Whose tasks"
    >
      <button
        v-for="v in VIEWS"
        :key="v.id"
        type="button"
        role="tab"
        :aria-selected="view === v.id"
        class="flex items-center gap-1.5 rounded-md px-3 py-1 text-[12px] font-medium transition-all"
        :class="
          view === v.id
            ? 'bg-surface text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        "
        @click="view = v.id"
      >
        {{ v.label }}
        <span
          v-if="v.id === 'check' && toCheck"
          class="tabular rounded-full bg-warning/25 px-1.5 text-[11px] text-warning-ink"
          >{{ toCheck }}</span
        >
      </button>
    </div>

    <div v-if="tasks.isLoading.value" class="space-y-2">
      <Skeleton v-for="i in 8" :key="i" class="h-16 rounded-xl" />
    </div>
    <div v-else class="surface overflow-hidden rounded-xl">
      <EmptyState
        v-if="!rows.length"
        :icon="CircleCheckBig"
        :title="
          status === 'awaiting'
            ? 'Nothing waiting for a check'
            : status === 'completed'
              ? 'Nothing completed here yet'
              : 'All caught up'
        "
        description="Try another view or status."
      />
      <ul v-else class="divide-y">
        <li
          v-for="t in rows"
          :key="t.id"
          class="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-surface-muted/40 md:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
          :data-testid="`task-${t.id}`"
        >
          <Checkbox
            :model-value="!!t.doneAt"
            :disabled="!canComplete(t) || toggle.isPending.value || !!t.verifiedAt"
            :aria-label="t.doneAt ? `Reopen ${t.title}` : `Complete ${t.title}`"
            @update:model-value="toggle.mutate(t)"
          />
          <div class="min-w-0">
            <p
              class="truncate text-[13px] font-medium"
              :class="t.doneAt ? 'text-muted-foreground line-through decoration-1' : ''"
            >
              {{ t.title }}
            </p>
            <p class="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
              <span
                :class="statusOf(t) === 'overdue' ? 'font-medium text-danger-ink' : ''"
                :title="shortDate(t.dueAt)"
              >
                {{ t.doneAt ? `done ${relative(t.doneAt)}` : `due ${relative(t.dueAt)}` }}
              </span>
              <span v-if="t.deal" class="truncate">· {{ t.deal.title }}</span>
            </p>
          </div>

          <!-- assignee -->
          <div class="col-start-2 flex min-w-0 items-center gap-2 md:col-start-auto">
            <PersonAvatar :id="t.employeeId" :name="t.employee?.user?.name ?? '?'" size="sm" />
            <div class="min-w-0 leading-tight">
              <p class="truncate text-[12px] font-medium">{{ t.employee?.user?.name }}</p>
              <p class="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                <UserRound class="size-3" /> by {{ t.createdBy?.name ?? 'system' }}
              </p>
            </div>
          </div>

          <!-- checker -->
          <div class="col-start-2 flex min-w-0 items-center gap-2 md:col-start-auto">
            <template v-if="t.checker">
              <span
                class="grid size-7 shrink-0 place-items-center rounded-full bg-lavender text-lavender-foreground"
                ><ShieldCheck class="size-3.5"
              /></span>
              <div class="min-w-0 leading-tight">
                <p class="truncate text-[12px] font-medium">
                  {{ t.checker.user?.name }}{{ t.checkerId === me ? ' (you)' : '' }}
                </p>
                <p class="text-[11px] text-muted-foreground">checker</p>
              </div>
            </template>
            <span v-else class="text-[12px] text-muted-foreground">No checker</span>
          </div>

          <div class="col-start-2 flex items-center justify-end gap-2 md:col-start-auto">
            <template v-if="canReview(t)">
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button
                    size="sm"
                    variant="outline"
                    class="h-8"
                    :disabled="review.isPending.value"
                    :aria-label="`Send back ${t.title}`"
                    @click="review.mutate({ id: t.id, approve: false })"
                  >
                    <RotateCcw class="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Send back to {{ t.employee?.user?.name }}</TooltipContent>
              </Tooltip>
              <Button
                size="sm"
                class="h-8"
                :disabled="review.isPending.value"
                data-testid="approve-task"
                @click="review.mutate({ id: t.id, approve: true })"
              >
                <Check class="size-3.5" /> Approve
              </Button>
            </template>
            <span
              v-else
              class="rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1"
              :class="STATUS_PILL[statusOf(t)].cls"
              >{{ STATUS_PILL[statusOf(t)].label }}</span
            >
          </div>
        </li>
      </ul>
    </div>

    <TaskDialog v-model:open="newTask" />
  </div>
</template>
