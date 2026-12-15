<script setup lang="ts">
defineProps<{ title: string; description?: string; eyebrow?: string }>();
</script>

<template>
  <header class="flex flex-wrap items-end justify-between gap-4 pb-5">
    <div class="min-w-0 animate-fade-up">
      <p v-if="eyebrow" class="eyebrow mb-1">{{ eyebrow }}</p>
      <h1 class="text-[22px] leading-tight font-semibold">{{ title }}</h1>
      <p v-if="description" class="mt-1 max-w-2xl text-[13px] text-muted-foreground">
        {{ description }}
      </p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap items-center gap-2"><slot /></div>
  </header>
</template>
