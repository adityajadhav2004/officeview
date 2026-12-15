<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateDepartment } from '@/composables/queries';

const open = defineModel<boolean>('open', { required: true });
const create = useCreateDepartment();
const COLORS = ['#5b5bf0', '#0f9f9a', '#d9468f', '#e0892f', '#3b82f6', '#8b5cf6', '#16a34a'];
const name = ref('');
const color = ref(COLORS[3]!);
const tracksRevenue = ref(false);
watch(open, (o) => o && ((name.value = ''), (tracksRevenue.value = false)));

async function submit() {
  if (name.value.trim().length < 2) return;
  await create.mutateAsync({
    name: name.value.trim(),
    color: color.value,
    tracksRevenue: tracksRevenue.value,
  });
  open.value = false;
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>New department</DialogTitle>
        <DialogDescription
          >A new office is added to the campus, next to the others.</DialogDescription
        >
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="submit">
        <div class="grid gap-1.5">
          <Label for="nd-name">Name</Label
          ><Input id="nd-name" v-model="name" placeholder="e.g. Customer Success" required />
        </div>
        <div class="grid gap-1.5">
          <Label>Colour</Label>
          <div class="flex gap-2" role="radiogroup" aria-label="Department colour">
            <button
              v-for="c in COLORS"
              :key="c"
              type="button"
              role="radio"
              :aria-checked="color === c"
              :aria-label="c"
              class="size-7 rounded-full ring-offset-2 ring-offset-background transition-all"
              :class="color === c ? 'ring-2 ring-foreground' : ''"
              :style="{ background: c }"
              @click="color = c"
            />
          </div>
        </div>
        <label class="flex items-start gap-3 text-[13px]">
          <Checkbox v-model="tracksRevenue" class="mt-0.5" />
          <span
            >Scored on revenue<span class="block text-[12px] text-muted-foreground"
              >Sales-style teams. Otherwise people are scored on follow-up and response time.</span
            ></span
          >
        </label>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">Cancel</Button>
          <Button type="submit" :disabled="name.trim().length < 2 || create.isPending.value"
            >Create department</Button
          >
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
