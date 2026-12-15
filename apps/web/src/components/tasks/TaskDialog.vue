<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CalendarClock, ListPlus, ShieldCheck, UserRound } from '@lucide/vue';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useCreateTask, useEmployees } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';

/**
 * Create / assign a task. "Assign to" only lists people the caller can see (their team for a manager,
 * themselves for an employee); the API enforces the same rule. The checker verifies the work once done.
 */
const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ assigneeId?: string | null }>();
const auth = useAuthStore();
const employees = useEmployees();
const create = useCreateTask();

const NONE = 'none';
const title = ref('');
const assignee = ref('');
const checker = ref(NONE);
const due = ref('');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const days = (n: number) => iso(new Date(Date.now() + n * 86_400_000));
const QUICK = [
  { label: 'Today', value: () => days(0) },
  { label: 'Tomorrow', value: () => days(1) },
  { label: 'In 3 days', value: () => days(3) },
  { label: 'Next week', value: () => days(7) },
];

const people = computed(() => employees.data.value ?? []);
const me = computed(() => auth.user?.employeeId ?? null);
watch(
  open,
  (o) => {
    if (!o) return;
    title.value = '';
    due.value = days(1);
    assignee.value =
      props.assigneeId ??
      (people.value.length === 1
        ? people.value[0]!.id
        : (people.value.find((p) => p.id !== me.value)?.id ?? me.value ?? ''));
    // Default checker: the person assigning (when they are not the assignee).
    checker.value = me.value && me.value !== assignee.value ? me.value : NONE;
  },
  { immediate: true },
);
watch(assignee, (a) => {
  if (checker.value === a) checker.value = NONE;
});
const checkers = computed(() => people.value.filter((p) => p.id !== assignee.value));
const person = (id: string) => people.value.find((p) => p.id === id);
const valid = computed(() => title.value.trim().length > 1 && !!assignee.value && !!due.value);

async function submit() {
  if (!valid.value) return;
  await create.mutateAsync({
    employeeId: assignee.value,
    title: title.value.trim(),
    dueAt: new Date(`${due.value}T17:00:00`).toISOString(),
    checkerId: checker.value === NONE ? null : checker.value,
  });
  open.value = false;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="gap-0 overflow-hidden p-0 sm:max-w-md" data-testid="task-dialog">
      <div
        class="relative px-6 pt-6 pb-5"
        style="
          background: linear-gradient(
            180deg,
            color-mix(in oklch, var(--primary) 12%, transparent),
            transparent
          );
        "
      >
        <DialogHeader class="gap-1">
          <div
            class="mb-2 grid size-10 place-items-center rounded-xl text-white shadow-md"
            style="background: var(--brand-gradient)"
          >
            <ListPlus class="size-5" />
          </div>
          <DialogTitle class="text-[17px]">{{
            assigneeId ? 'Assign a task' : 'New task'
          }}</DialogTitle>
          <DialogDescription
            >Done by the due date counts toward the follow-up standard. A checker signs the work
            off.</DialogDescription
          >
        </DialogHeader>
      </div>

      <form class="grid gap-4 px-6 pb-2" @submit.prevent="submit">
        <div class="grid gap-1.5">
          <Label for="task-title">Task</Label>
          <Input
            id="task-title"
            v-model="title"
            placeholder="e.g. Follow up on the Metro Foods proposal"
            class="h-10"
            autofocus
            required
          />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="grid gap-1.5">
            <Label for="task-assignee" class="flex items-center gap-1.5"
              ><UserRound class="size-3.5 text-muted-foreground" /> Assign to</Label
            >
            <Select v-model="assignee">
              <SelectTrigger id="task-assignee" class="h-10 w-full" data-testid="task-assignee">
                <SelectValue placeholder="Choose a person">
                  <span v-if="person(assignee)" class="flex items-center gap-2">
                    <PersonAvatar :id="assignee" :name="person(assignee)!.name" size="xs" />{{
                      person(assignee)!.name
                    }}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent class="max-h-72">
                <SelectItem v-for="p in people" :key="p.id" :value="p.id">
                  <span class="flex items-center gap-2"
                    ><PersonAvatar :id="p.id" :name="p.name" size="xs" />{{ p.name
                    }}<span class="text-[11px] text-muted-foreground">{{ p.title }}</span></span
                  >
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="grid gap-1.5">
            <Label for="task-checker" class="flex items-center gap-1.5"
              ><ShieldCheck class="size-3.5 text-muted-foreground" /> Checker</Label
            >
            <Select v-model="checker">
              <SelectTrigger id="task-checker" class="h-10 w-full" data-testid="task-checker">
                <SelectValue>
                  <span v-if="person(checker)" class="flex items-center gap-2"
                    ><PersonAvatar :id="checker" :name="person(checker)!.name" size="xs" />{{
                      person(checker)!.name
                    }}</span
                  >
                  <span v-else class="text-muted-foreground">No checker</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent class="max-h-72">
                <SelectItem :value="NONE">No checker</SelectItem>
                <SelectItem v-for="p in checkers" :key="p.id" :value="p.id">
                  <span class="flex items-center gap-2"
                    ><PersonAvatar :id="p.id" :name="p.name" size="xs" />{{ p.name
                    }}{{ p.id === me ? ' (you)' : '' }}</span
                  >
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div class="grid gap-1.5">
          <Label for="task-due" class="flex items-center gap-1.5"
            ><CalendarClock class="size-3.5 text-muted-foreground" /> Due</Label
          >
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="q in QUICK"
              :key="q.label"
              type="button"
              class="rounded-full px-3 py-1 text-[12px] font-medium ring-1 transition-colors"
              :class="
                due === q.value()
                  ? 'bg-foreground text-background ring-foreground'
                  : 'bg-surface-muted text-muted-foreground ring-border hover:text-foreground'
              "
              @click="due = q.value()"
            >
              {{ q.label }}
            </button>
          </div>
          <Input id="task-due" v-model="due" type="date" :min="days(0)" class="h-10" required />
        </div>
        <p
          v-if="!people.length"
          class="rounded-lg bg-warning/15 px-3 py-2 text-[12px] text-warning-ink"
        >
          You can only assign tasks to people you can see. Nobody is in your view yet.
        </p>
      </form>

      <DialogFooter class="mt-4 border-t px-6 py-4">
        <Button type="button" variant="ghost" @click="open = false">Cancel</Button>
        <Button
          :disabled="!valid || create.isPending.value"
          data-testid="submit-task"
          @click="submit"
        >
          {{ create.isPending.value ? 'Assigning…' : 'Assign task' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
