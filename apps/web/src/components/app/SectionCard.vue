<script setup lang="ts">
defineProps<{ title?: string; description?: string; flush?: boolean }>();
</script>

<template>
  <section class="surface overflow-hidden rounded-xl">
    <header
      v-if="title || $slots.actions"
      class="flex items-center justify-between gap-3 border-b px-4 py-3"
    >
      <div>
        <h2 class="text-[13px] font-semibold">{{ title }}</h2>
        <p v-if="description" class="text-[12px] text-muted-foreground">{{ description }}</p>
      </div>
      <div class="flex items-center gap-2"><slot name="actions" /></div>
    </header>
    <div :class="flush ? '' : 'p-4'"><slot /></div>
  </section>
</template>
