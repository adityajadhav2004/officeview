<script setup lang="ts">
import { computed } from 'vue';
import { Check, Trash2 } from '@lucide/vue';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import type { Deal, DealStage } from '@/api/types';
import { date, initials, money, STAGE_META, STAGES, stageLabel, tintFor } from '@/lib/format';

const props = defineProps<{ deal: Deal | null }>();
const emit = defineEmits<{ close: []; move: [stage: DealStage]; remove: [] }>();
const open = computed({ get: () => !!props.deal, set: (v) => !v && emit('close') });
const flow: DealStage[] = STAGES.filter((s) => s !== 'LOST');
const reached = (s: DealStage) =>
  props.deal &&
  (props.deal.stage === 'LOST' ? false : flow.indexOf(s) <= flow.indexOf(props.deal.stage));
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      side="right"
      class="gap-0 p-0 sm:max-w-md md:!top-3 md:!right-3 md:!bottom-3 md:!h-auto md:rounded-2xl md:border"
      data-testid="deal-sheet"
    >
      <template v-if="deal">
        <SheetHeader class="border-b p-5">
          <div class="flex items-center gap-3">
            <span
              class="grid size-11 place-items-center rounded-xl text-sm font-semibold text-white"
              :style="{ background: tintFor(deal.companyId) }"
              >{{ initials(deal.company?.name ?? '?') }}</span
            >
            <div class="min-w-0">
              <SheetTitle class="truncate">{{ deal.company?.name }}</SheetTitle>
              <SheetDescription class="truncate">{{ deal.title }}</SheetDescription>
            </div>
          </div>
          <p class="tabular mt-4 text-[28px] leading-none font-semibold">{{ money(deal.value) }}</p>
        </SheetHeader>

        <div class="space-y-6 p-5">
          <section>
            <p class="eyebrow mb-2">Stage</p>
            <ol class="flex gap-1" aria-label="Move deal to stage">
              <li v-for="s in flow" :key="s" class="flex-1">
                <button
                  type="button"
                  class="w-full rounded-lg py-1.5 text-[11px] font-medium transition-colors"
                  :class="
                    deal.stage === s
                      ? 'bg-foreground text-background'
                      : reached(s)
                        ? 'bg-primary/12 text-primary'
                        : 'bg-surface-muted text-muted-foreground hover:bg-accent'
                  "
                  :aria-current="deal.stage === s ? 'step' : undefined"
                  @click="emit('move', s)"
                >
                  <Check v-if="reached(s) && deal.stage !== s" class="mx-auto size-3" />
                  <span v-else>{{ stageLabel(s) }}</span>
                </button>
              </li>
            </ol>
            <button
              type="button"
              class="mt-2 text-[12px] font-medium"
              :class="
                deal.stage === 'LOST'
                  ? 'text-danger-ink'
                  : 'text-muted-foreground hover:text-danger-ink'
              "
              @click="emit('move', 'LOST')"
            >
              {{ deal.stage === 'LOST' ? 'Marked as lost' : 'Mark as lost' }}
            </button>
          </section>

          <dl class="surface divide-y rounded-xl text-[13px]">
            <div class="flex items-center justify-between px-4 py-2.5">
              <dt class="text-muted-foreground">Owner</dt>
              <dd class="flex items-center gap-2">
                <PersonAvatar
                  :id="deal.ownerId"
                  :name="deal.owner?.user?.name ?? '?'"
                  size="xs"
                />{{ deal.owner?.user?.name }}
              </dd>
            </div>
            <div class="flex items-center justify-between px-4 py-2.5">
              <dt class="text-muted-foreground">Stage</dt>
              <dd class="flex items-center gap-1.5">
                <span class="size-2 rounded-full" :class="STAGE_META[deal.stage].dot" />{{
                  stageLabel(deal.stage)
                }}
              </dd>
            </div>
            <div class="flex items-center justify-between px-4 py-2.5">
              <dt class="text-muted-foreground">Win probability</dt>
              <dd class="tabular">{{ Math.round(STAGE_META[deal.stage].probability * 100) }}%</dd>
            </div>
            <div class="flex items-center justify-between px-4 py-2.5">
              <dt class="text-muted-foreground">Created</dt>
              <dd>{{ date(deal.createdAt) }}</dd>
            </div>
            <div class="flex items-center justify-between px-4 py-2.5">
              <dt class="text-muted-foreground">Closed</dt>
              <dd>{{ date(deal.closedAt) }}</dd>
            </div>
          </dl>

          <Button
            variant="outline"
            class="w-full text-danger-ink hover:bg-danger/8 hover:text-danger-ink"
            @click="emit('remove')"
            ><Trash2 class="size-4" /> Delete deal</Button
          >
        </div>
      </template>
    </SheetContent>
  </Sheet>
</template>
