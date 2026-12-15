import { defineStore } from 'pinia';
import { ref } from 'vue';

/** The employee selected in the 3D office (or the 2D list). */
export const useSelectionStore = defineStore('selection', () => {
  const selectedId = ref<string | null>(null);
  const hoveredId = ref<string | null>(null);
  const select = (id: string | null) => (selectedId.value = id);
  const hover = (id: string | null) => (hoveredId.value = id);
  return { selectedId, hoveredId, select, hover };
});
