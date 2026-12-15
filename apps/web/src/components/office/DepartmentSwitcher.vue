<script setup lang="ts">
import { LayoutGrid } from '@lucide/vue';
import type { Office } from '@/api/types';

defineProps<{
  departments: Office['departments'];
  activeId: string | null | undefined;
  campus?: boolean;
}>();
const emit = defineEmits<{ select: [id: string | null] }>();
</script>

<template>
  <div
    class="glass flex h-9 items-center gap-0.5 overflow-x-auto rounded-xl p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    role="tablist"
    aria-label="Department"
  >
    <button
      v-if="campus"
      type="button"
      role="tab"
      :aria-selected="activeId === null"
      class="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-all"
      :class="
        activeId === null
          ? 'bg-surface text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      "
      data-testid="dept-campus"
      @click="emit('select', null)"
    >
      <LayoutGrid class="size-3.5" /> Campus
    </button>
    <button
      v-for="d in departments"
      :key="d.id"
      type="button"
      role="tab"
      :aria-selected="activeId === d.id"
      class="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-all"
      :class="
        activeId === d.id
          ? 'bg-surface text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      "
      :data-testid="`dept-${d.name}`"
      @click="emit('select', d.id)"
    >
      <span class="size-2 rounded-full" :style="{ background: d.color }" />
      {{ d.name }}
      <span class="tabular text-[11px] opacity-60">{{ d.kpis.employees }}</span>
    </button>
  </div>
</template>
