<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCompanies, useCreateDeal, useEmployees } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';
import type { DealStage } from '@/api/types';
import { STAGE_META, STAGES, stageLabel } from '@/lib/format';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ stage?: DealStage }>();
const auth = useAuthStore();
const companies = useCompanies();
const employees = useEmployees();
const create = useCreateDeal();

const form = ref({ companyId: '', title: '', value: '', stage: 'LEAD' as DealStage, ownerId: '' });
watch(open, (o) => {
  if (o)
    form.value = {
      companyId: '',
      title: '',
      value: '',
      stage: props.stage ?? 'LEAD',
      ownerId: auth.user?.employeeId ?? '',
    };
});
const canPickOwner = computed(() => auth.user?.scope !== 'OWN');
const valid = computed(
  () =>
    form.value.companyId &&
    form.value.title.trim() &&
    Number(form.value.value) > 0 &&
    (form.value.ownerId || !canPickOwner.value),
);

async function submit() {
  if (!valid.value) return;
  await create.mutateAsync({
    companyId: form.value.companyId,
    title: form.value.title.trim(),
    value: Number(form.value.value),
    stage: form.value.stage,
    ownerId: form.value.ownerId || undefined,
  });
  open.value = false;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>New deal</DialogTitle>
        <DialogDescription>Add an opportunity to the pipeline.</DialogDescription>
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="submit">
        <div class="grid gap-1.5">
          <Label for="deal-company">Company</Label>
          <Select v-model="form.companyId">
            <SelectTrigger id="deal-company" class="w-full"
              ><SelectValue placeholder="Choose a company"
            /></SelectTrigger>
            <SelectContent class="max-h-64">
              <SelectItem v-for="c in companies.data.value" :key="c.id" :value="c.id">{{
                c.name
              }}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="grid gap-1.5">
          <Label for="deal-title">Title</Label>
          <Input id="deal-title" v-model="form.title" placeholder="e.g. Fleet expansion" required />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1.5">
            <Label for="deal-value">Value (USD)</Label>
            <Input
              id="deal-value"
              v-model="form.value"
              type="number"
              min="1"
              step="100"
              placeholder="15000"
              required
            />
          </div>
          <div class="grid gap-1.5">
            <Label for="deal-stage">Stage</Label>
            <Select v-model="form.stage">
              <SelectTrigger id="deal-stage" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="s in STAGES" :key="s" :value="s"
                  ><span class="size-2 rounded-full" :class="STAGE_META[s].dot" />
                  {{ stageLabel(s) }}</SelectItem
                >
              </SelectContent>
            </Select>
          </div>
        </div>
        <div v-if="canPickOwner" class="grid gap-1.5">
          <Label for="deal-owner">Owner</Label>
          <Select v-model="form.ownerId">
            <SelectTrigger id="deal-owner" class="w-full"
              ><SelectValue placeholder="Assign to"
            /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="e in employees.data.value" :key="e.id" :value="e.id">{{
                e.name
              }}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">Cancel</Button>
          <Button type="submit" :disabled="!valid || create.isPending.value">{{
            create.isPending.value ? 'Creating…' : 'Create deal'
          }}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
