<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Clock, Repeat, Wallet } from '@lucide/vue';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { useStandards, useUpdateStandards } from '@/composables/queries';
import { money } from '@/lib/format';

const open = defineModel<boolean>('open', { required: true });
const standards = useStandards();
const save = useUpdateStandards();
const revenue = ref([50_000]);
const followUp = ref([80]);
const response = ref([4]);

watch(
  [() => standards.data.value, open],
  ([s]) => {
    if (!s) return;
    revenue.value = [s.revenueTargetPerMonth];
    followUp.value = [s.minFollowUpRate];
    response.value = [s.maxResponseHours];
  },
  { immediate: true },
);
const dirty = computed(() => {
  const s = standards.data.value;
  return (
    !!s &&
    (revenue.value[0] !== s.revenueTargetPerMonth ||
      followUp.value[0] !== s.minFollowUpRate ||
      response.value[0] !== s.maxResponseHours)
  );
});

async function submit() {
  await save.mutateAsync({
    revenueTargetPerMonth: revenue.value[0]!,
    minFollowUpRate: followUp.value[0]!,
    maxResponseHours: response.value[0]!,
  });
  open.value = false;
}
const rows = computed(() => [
  {
    id: 'rev',
    icon: Wallet,
    label: 'Revenue target',
    unit: 'per person, per month',
    weight: '50%',
    model: revenue,
    min: 5000,
    max: 200000,
    step: 5000,
    show: money(revenue.value[0]!),
    testid: 'slider-revenue',
  },
  {
    id: 'fu',
    icon: Repeat,
    label: 'Minimum follow-up rate',
    unit: 'tasks done on time',
    weight: '25%',
    model: followUp,
    min: 0,
    max: 100,
    step: 5,
    show: `${followUp.value[0]}%`,
  },
  {
    id: 'rt',
    icon: Clock,
    label: 'Maximum response time',
    unit: 'average, in hours',
    weight: '25%',
    model: response,
    min: 1,
    max: 48,
    step: 1,
    show: `${response.value[0]}h`,
  },
]);
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      side="right"
      class="gap-0 p-0 sm:max-w-md md:!top-[72px] md:!right-3 md:!bottom-3 md:!h-auto md:rounded-2xl md:border"
      data-testid="standards-sheet"
    >
      <SheetHeader class="border-b p-5">
        <SheetTitle>Performance standards</SheetTitle>
        <SheetDescription
          >What “on standard” means for your team. Saving re-scores everyone
          instantly.</SheetDescription
        >
      </SheetHeader>
      <div class="space-y-3 p-5">
        <div v-for="r in rows" :key="r.id" class="surface space-y-4 rounded-xl p-4">
          <div class="flex items-start gap-3">
            <span
              class="grid size-8 place-items-center rounded-lg bg-lavender text-lavender-foreground"
              ><component :is="r.icon" class="size-4"
            /></span>
            <div class="flex-1">
              <p :id="`std-${r.id}`" class="text-[13px] font-medium">{{ r.label }}</p>
              <p class="text-[11px] text-muted-foreground">{{ r.unit }} · weight {{ r.weight }}</p>
            </div>
            <span class="tabular text-[17px] font-semibold">{{ r.show }}</span>
          </div>
          <Slider
            v-model="r.model.value"
            :min="r.min"
            :max="r.max"
            :step="r.step"
            :aria-labelledby="`std-${r.id}`"
            :data-testid="r.testid"
          />
        </div>
      </div>
      <SheetFooter class="mt-auto border-t p-4">
        <Button variant="ghost" @click="open = false">Cancel</Button>
        <Button
          :disabled="save.isPending.value || !dirty"
          data-testid="save-standards"
          @click="submit"
          >{{ save.isPending.value ? 'Saving…' : 'Save and re-score' }}</Button
        >
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
