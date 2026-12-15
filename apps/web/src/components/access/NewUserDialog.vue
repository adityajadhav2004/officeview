<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Dices } from '@lucide/vue';
import { ROLE_DEFAULTS, type RoleKey } from '@officeview/shared';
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
import { useCreateUser, useDepartments } from '@/composables/queries';
import { ROLE_LABEL, SCOPE_META } from './access';

const open = defineModel<boolean>('open', { required: true });
const departments = useDepartments();
const create = useCreateUser();
const blank = () => ({
  name: '',
  email: '',
  password: '',
  role: 'EMPLOYEE' as RoleKey,
  departmentId: '',
  title: '',
  team: '',
});
const form = ref(blank());
watch(
  open,
  (o) => o && (form.value = { ...blank(), departmentId: departments.data.value?.[0]?.id ?? '' }),
);

function generate() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  form.value.password = Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
const valid = computed(
  () =>
    form.value.name.trim().length > 1 &&
    /.+@.+\..+/.test(form.value.email) &&
    form.value.password.length >= 8,
);

async function submit() {
  if (!valid.value) return;
  await create.mutateAsync({
    name: form.value.name.trim(),
    email: form.value.email.trim(),
    password: form.value.password,
    role: form.value.role,
    departmentId: form.value.departmentId || undefined,
    title: form.value.title || undefined,
    team: form.value.team || undefined,
  });
  open.value = false;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>New user</DialogTitle>
        <DialogDescription
          >They get the role's default view ({{
            SCOPE_META[ROLE_DEFAULTS[form.role].scope].label.toLowerCase()
          }}). Fine-tune it after creating.</DialogDescription
        >
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="submit">
        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1.5">
            <Label for="nu-name">Full name</Label
            ><Input id="nu-name" v-model="form.name" required />
          </div>
          <div class="grid gap-1.5">
            <Label for="nu-email">Work email</Label
            ><Input id="nu-email" v-model="form.email" type="email" required />
          </div>
        </div>
        <div class="grid gap-1.5">
          <Label for="nu-pass">Temporary password</Label>
          <div class="flex gap-2">
            <Input id="nu-pass" v-model="form.password" minlength="8" required class="font-mono" />
            <Button type="button" variant="outline" @click="generate"
              ><Dices class="size-4" /> Generate</Button
            >
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1.5">
            <Label for="nu-role">Role</Label>
            <Select v-model="form.role">
              <SelectTrigger id="nu-role" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent
                ><SelectItem v-for="(label, r) in ROLE_LABEL" :key="r" :value="r">{{
                  label
                }}</SelectItem></SelectContent
              >
            </Select>
          </div>
          <div class="grid gap-1.5">
            <Label for="nu-dept">Department</Label>
            <Select v-model="form.departmentId">
              <SelectTrigger id="nu-dept" class="w-full"
                ><SelectValue placeholder="Choose"
              /></SelectTrigger>
              <SelectContent
                ><SelectItem v-for="d in departments.data.value" :key="d.id" :value="d.id">{{
                  d.name
                }}</SelectItem></SelectContent
              >
            </Select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1.5">
            <Label for="nu-title">Job title</Label
            ><Input id="nu-title" v-model="form.title" placeholder="e.g. Account Executive" />
          </div>
          <div class="grid gap-1.5">
            <Label for="nu-team">Team</Label
            ><Input id="nu-team" v-model="form.team" placeholder="e.g. East" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">Cancel</Button>
          <Button
            type="submit"
            :disabled="!valid || create.isPending.value"
            data-testid="create-user"
            >{{ create.isPending.value ? 'Creating…' : 'Create user' }}</Button
          >
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
