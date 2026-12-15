<script setup lang="ts">
import { computed } from 'vue';
import { Radio } from '@lucide/vue';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { liveFeed } from '@/composables/useLive';
import { useSelectionStore } from '@/stores/selection';
import { relative, STATUS_META, TONE_DOT } from '@/lib/format';
import type { HudEmployee } from './types';

const props = defineProps<{ employees: HudEmployee[] }>();
const selection = useSelectionStore();
const items = computed(() =>
  liveFeed.value
    .map((f) => ({ ...f, e: props.employees.find((e) => e.id === f.employeeId) }))
    .filter((f) => f.e)
    .slice(0, 5),
);
</script>

<template>
  <section class="glass rounded-2xl px-4 py-3" aria-label="Live activity" aria-live="polite">
    <header class="mb-2 flex items-center gap-2">
      <Radio class="size-3.5 text-primary" />
      <h2 class="text-[13px] font-semibold">Live activity</h2>
      <span class="relative ml-auto flex size-2"
        ><span class="absolute inset-0 animate-ping rounded-full bg-available opacity-60" /><span
          class="relative size-2 rounded-full bg-available"
      /></span>
    </header>
    <p v-if="!items.length" class="py-2 text-[12px] text-muted-foreground">Waiting for activity…</p>
    <TransitionGroup v-else tag="ul" class="space-y-1" enter-active-class="animate-fade-up">
      <li v-for="i in items" :key="i.id">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-surface/70"
          @click="selection.select(i.employeeId)"
        >
          <PersonAvatar :id="i.employeeId" :name="i.e!.name" size="xs" />
          <span class="min-w-0 flex-1 truncate text-[12px]">
            <b class="font-medium">{{ i.e!.name.split(' ')[0] }}</b>
            <span class="text-muted-foreground"> is now </span>
            <span class="inline-flex items-center gap-1"
              ><span
                class="size-1.5 rounded-full"
                :class="TONE_DOT[STATUS_META[i.status].tone]"
              />{{ STATUS_META[i.status].detail.toLowerCase() }}</span
            >
          </span>
          <time class="shrink-0 text-[10px] text-muted-foreground">{{ relative(i.at) }}</time>
        </button>
      </li>
    </TransitionGroup>
  </section>
</template>
