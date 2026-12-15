import { defineStore } from 'pinia';
import { ref } from 'vue';

/** Which department's office the camera / HUD focus on. null = the whole campus, undefined = not chosen yet. */
export const useDepartmentStore = defineStore('department', () => {
  const activeId = ref<string | null | undefined>(undefined);
  const select = (id: string | null) => (activeId.value = id);
  return { activeId, select };
});
