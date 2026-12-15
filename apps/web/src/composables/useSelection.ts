import { computed, type Ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useSelectionStore } from '@/stores/selection';

/** Selection + keyboard navigation over an ordered list of employee ids. */
export function useSelection(ids: Ref<string[]>) {
  const store = useSelectionStore();
  const { selectedId, hoveredId } = storeToRefs(store);
  const index = computed(() => (selectedId.value ? ids.value.indexOf(selectedId.value) : -1));

  function step(dir: 1 | -1) {
    if (!ids.value.length) return;
    const i =
      index.value < 0
        ? dir === 1
          ? 0
          : ids.value.length - 1
        : (index.value + dir + ids.value.length) % ids.value.length;
    store.select(ids.value[i] ?? null);
  }

  return {
    selectedId,
    hoveredId,
    select: store.select,
    hover: store.hover,
    next: () => step(1),
    prev: () => step(-1),
    clear: () => store.select(null),
  };
}
