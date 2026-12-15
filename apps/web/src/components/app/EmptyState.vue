<script setup lang="ts">
import type { Component } from 'vue';
defineProps<{ icon?: Component; title: string; description?: string }>();
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
    <div
      v-if="icon"
      class="mb-1 grid size-11 place-items-center rounded-xl bg-lavender text-lavender-foreground"
    >
      <component :is="icon" class="size-5" />
    </div>
    <p class="text-sm font-medium">{{ title }}</p>
    <p v-if="description" class="max-w-xs text-[13px] text-muted-foreground">{{ description }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
