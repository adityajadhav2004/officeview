<script setup lang="ts">
import { MousePointerClick, PhoneCall, Users2, Target } from '@lucide/vue';
import type { Office } from '@/api/types';
import { pct } from '@/lib/format';
import { useCountUp } from '@/composables/useCountUp';

const props = defineProps<{ office?: Office }>();
const calls = useCountUp(() => props.office?.kpis.calls ?? 0);
const meetings = useCountUp(() => props.office?.kpis.meetings ?? 0);
</script>

<template>
  <section
    class="glass flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl px-5 py-3.5"
    aria-label="Activity summary"
  >
    <div class="flex items-center gap-2.5">
      <span class="grid size-8 place-items-center rounded-lg bg-lavender text-lavender-foreground"
        ><PhoneCall class="size-4"
      /></span>
      <div>
        <p class="tabular text-[15px] font-semibold">{{ Math.round(calls).toLocaleString() }}</p>
        <p class="text-[11px] text-muted-foreground">calls</p>
      </div>
    </div>
    <div class="flex items-center gap-2.5">
      <span class="grid size-8 place-items-center rounded-lg bg-lavender text-lavender-foreground"
        ><Users2 class="size-4"
      /></span>
      <div>
        <p class="tabular text-[15px] font-semibold">{{ Math.round(meetings).toLocaleString() }}</p>
        <p class="text-[11px] text-muted-foreground">meetings</p>
      </div>
    </div>
    <div class="flex items-center gap-2.5">
      <span class="grid size-8 place-items-center rounded-lg bg-lavender text-lavender-foreground"
        ><Target class="size-4"
      /></span>
      <div>
        <p class="tabular text-[15px] font-semibold">{{ pct(office?.kpis.winRate) }}</p>
        <p class="text-[11px] text-muted-foreground">
          win rate · {{ office?.kpis.dealsWon ?? 0 }} won / {{ office?.kpis.dealsLost ?? 0 }} lost
        </p>
      </div>
    </div>
    <p class="flex items-center gap-1.5 text-[12px] text-muted-foreground sm:ml-auto">
      <MousePointerClick class="size-3.5" /> Click a person, or focus the office and use the arrow
      keys
    </p>
  </section>
</template>
