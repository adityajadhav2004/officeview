<script setup lang="ts">
import { Search } from '@lucide/vue';
const model = defineModel<string>({ required: true });
defineProps<{ placeholder?: string; label: string }>();
</script>

<template>
  <label
    class="surface flex h-9 w-full items-center gap-2 rounded-lg px-3 transition-shadow focus-within:ring-2 focus-within:ring-ring sm:w-72"
  >
    <Search class="size-3.5 shrink-0 text-muted-foreground" />
    <input
      v-model="model"
      type="search"
      :placeholder="placeholder"
      :aria-label="label"
      class="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
    />
  </label>
</template>
