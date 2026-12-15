<script setup lang="ts">
import { computed } from 'vue';
import type { LiveStatus } from '@/api/types';
import { STATUS_META, TONE_DOT } from '@/lib/format';

const props = defineProps<{ status: LiveStatus; label?: boolean }>();
const meta = computed(() => STATUS_META[props.status]);
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground"
    :title="meta.detail"
  >
    <span class="relative flex size-2">
      <span
        v-if="status === 'ON_CALL' || status === 'DEAL_WON'"
        class="absolute inset-0 animate-ping rounded-full opacity-60"
        :class="TONE_DOT[meta.tone]"
      />
      <span class="relative size-2 rounded-full" :class="TONE_DOT[meta.tone]" />
    </span>
    <span v-if="label">{{ meta.detail }}</span>
    <span v-else class="sr-only">{{ meta.label }}</span>
  </span>
</template>
