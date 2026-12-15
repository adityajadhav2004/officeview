import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { rangeFromPreset, type RangePreset } from '@officeview/shared';

export type RangeMode = RangePreset | 'custom';

/** Global date range: every query keys on (from, to), so changing it refetches rings, KPIs and charts. */
export const useRangeStore = defineStore('range', () => {
  const preset = ref<RangeMode>('6M');
  const custom = ref<{ from: string; to: string } | null>(null);

  const range = computed(() =>
    preset.value === 'custom' && custom.value
      ? custom.value
      : rangeFromPreset(preset.value === 'custom' ? '6M' : preset.value),
  );
  const from = computed(() => range.value.from);
  const to = computed(() => range.value.to);

  function setPreset(p: RangePreset) {
    preset.value = p;
  }
  function setCustom(fromDate: string, toDate: string) {
    custom.value = { from: fromDate, to: toDate };
    preset.value = 'custom';
  }

  return { preset, custom, from, to, setPreset, setCustom };
});
