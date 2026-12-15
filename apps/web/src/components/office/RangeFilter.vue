<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { CalendarRange } from '@lucide/vue';
import { parseDate, type DateValue } from '@internationalized/date';
import type { DateRange } from 'reka-ui';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RangeCalendar } from '@/components/ui/range-calendar';
import { Button } from '@/components/ui/button';
import { useRangeStore } from '@/stores/range';
import type { RangePreset } from '@officeview/shared';
import { shortDate } from '@/lib/format';

withDefaults(defineProps<{ glass?: boolean }>(), { glass: true });
const range = useRangeStore();
const open = ref(false);
// shallowRef: DateValue classes have private fields that deep ref unwrapping breaks.
const draft = shallowRef<DateRange>({ start: parseDate(range.from), end: parseDate(range.to) });
const PRESETS: { id: RangePreset; label: string }[] = [
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: '1Y', label: '1Y' },
];

function apply() {
  const s = draft.value.start as DateValue | undefined;
  const e = draft.value.end as DateValue | undefined;
  if (!s || !e) return;
  range.setCustom(s.toString(), e.add({ days: 1 }).toString()); // `to` is exclusive
  open.value = false;
}
const customLabel = computed(() =>
  range.preset === 'custom' ? `${shortDate(range.from)} – ${shortDate(range.to)}` : 'Custom',
);
</script>

<template>
  <div
    class="flex h-9 items-center gap-0.5 rounded-xl p-1"
    :class="glass ? 'glass' : 'bg-surface-muted ring-1 ring-border'"
    role="group"
    aria-label="Date range"
  >
    <button
      v-for="p in PRESETS"
      :key="p.id"
      type="button"
      :aria-label="`Last ${p.label}`"
      :aria-pressed="range.preset === p.id"
      class="tabular h-7 rounded-lg px-2.5 text-[12px] font-medium transition-all"
      :class="
        range.preset === p.id
          ? 'bg-surface text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      "
      @click="range.setPreset(p.id)"
    >
      {{ p.label }}
    </button>
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <button
          type="button"
          class="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-all"
          :class="
            range.preset === 'custom'
              ? 'bg-surface text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          "
          data-testid="custom-range"
        >
          <CalendarRange class="size-3.5" /> {{ customLabel }}
        </button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0" align="end">
        <RangeCalendar v-model="draft" :number-of-months="2" initial-focus />
        <div class="flex justify-end gap-2 border-t p-2">
          <Button variant="ghost" size="sm" @click="open = false">Cancel</Button>
          <Button size="sm" @click="apply">Apply range</Button>
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>
