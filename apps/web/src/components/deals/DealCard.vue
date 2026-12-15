<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight, Ellipsis, ExternalLink, Trash2 } from '@lucide/vue';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import type { Deal, DealStage } from '@/api/types';
import {
  compactMoney,
  initials,
  relative,
  STAGE_META,
  STAGES,
  stageLabel,
  tintFor,
} from '@/lib/format';

const props = defineProps<{ deal: Deal; dragging?: boolean }>();
const emit = defineEmits<{ open: []; move: [stage: DealStage]; remove: [] }>();
const company = computed(() => props.deal.company?.name ?? 'Unknown company');
const owner = computed(() => props.deal.owner?.user?.name ?? '');
</script>

<template>
  <article
    class="group surface lift relative cursor-grab rounded-xl p-3 active:cursor-grabbing"
    :class="dragging ? 'opacity-40' : ''"
    draggable="true"
    :data-testid="`deal-${deal.id}`"
    :aria-label="`${company}, ${deal.title}, ${compactMoney(deal.value)}, ${stageLabel(deal.stage)}`"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter="emit('open')"
  >
    <div class="flex items-start gap-2.5">
      <span
        class="grid size-8 shrink-0 place-items-center rounded-lg text-[11px] font-semibold text-white"
        :style="{ background: tintFor(deal.companyId) }"
        aria-hidden="true"
        >{{ initials(company) }}</span
      >
      <div class="min-w-0 flex-1">
        <p class="truncate text-[13px] font-semibold">{{ company }}</p>
        <p class="truncate text-[12px] text-muted-foreground">{{ deal.title }}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <button
            type="button"
            class="grid size-6 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-accent focus-visible:opacity-100 data-[state=open]:opacity-100"
            :aria-label="`Actions for ${company} ${deal.title}`"
            @click.stop
          >
            <Ellipsis class="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-48" @click.stop>
          <DropdownMenuItem @select="emit('open')"
            ><ExternalLink class="size-4" /> Open deal</DropdownMenuItem
          >
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><ArrowRight class="size-4" /> Move to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem
                v-for="s in STAGES"
                :key="s"
                :disabled="s === deal.stage"
                @select="emit('move', s)"
              >
                <span class="size-2 rounded-full" :class="STAGE_META[s].dot" /> {{ stageLabel(s) }}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" @select="emit('remove')"
            ><Trash2 class="size-4" /> Delete</DropdownMenuItem
          >
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <div class="mt-3 flex items-center justify-between gap-2">
      <span class="tabular text-[14px] font-semibold">{{ compactMoney(deal.value) }}</span>
      <span class="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <PersonAvatar v-if="owner" :id="deal.ownerId" :name="owner" size="xs" />
        <span class="truncate">{{ relative(deal.closedAt ?? deal.updatedAt) }}</span>
      </span>
    </div>
  </article>
</template>
