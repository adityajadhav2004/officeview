<script setup lang="ts">
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { initials, tintFor } from '@/lib/format';

withDefaults(
  defineProps<{ id?: string | null; name: string; size?: 'xs' | 'sm' | 'md' | 'lg' }>(),
  { size: 'sm' },
);
/** Box size on the avatar, text size on the initials (the fallback sets its own font size otherwise). */
const BOX = { xs: 'size-5', sm: 'size-7', md: 'size-9', lg: 'size-12' };
const TEXT = { xs: 'text-[8px] tracking-tight', sm: 'text-[10px]', md: 'text-xs', lg: 'text-sm' };
</script>

<template>
  <Avatar :class="BOX[size]" class="shrink-0 ring-2 ring-background">
    <AvatarFallback
      class="leading-none font-semibold text-white"
      :class="TEXT[size]"
      :style="{ background: id ? tintFor(id) : 'var(--primary)' }"
      >{{ initials(name) }}</AvatarFallback
    >
  </Avatar>
</template>
