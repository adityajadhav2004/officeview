<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { refDebounced } from '@vueuse/core';
import { ArrowDownUp, Inbox, Plus } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import PageHeader from '@/components/app/PageHeader.vue';
import EmptyState from '@/components/app/EmptyState.vue';
import SearchInput from '@/components/app/SearchInput.vue';
import DealCard from '@/components/deals/DealCard.vue';
import DealDialog from '@/components/deals/DealDialog.vue';
import DealSheet from '@/components/deals/DealSheet.vue';
import { useDeals, useDeleteDeal, useEmployees, useMoveDeal } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';
import type { Deal, DealStage } from '@/api/types';
import { compactMoney, STAGE_META, STAGES, stageLabel } from '@/lib/format';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const q = ref('');
const dq = refDebounced(q, 250);
const owner = ref(typeof route.query.owner === 'string' ? route.query.owner : 'all');
const sort = ref<'recent' | 'value' | 'name'>('recent');
const deals = useDeals(() => ({
  q: dq.value || undefined,
  ownerId: owner.value === 'all' ? undefined : owner.value,
}));
const employees = useEmployees();
const move = useMoveDeal();
const remove = useDeleteDeal();

const PAGE = 25;
const shown = ref<Record<string, number>>({});
const sorter = computed(() => {
  if (sort.value === 'value') return (a: Deal, b: Deal) => b.value - a.value;
  if (sort.value === 'name')
    return (a: Deal, b: Deal) => (a.company?.name ?? '').localeCompare(b.company?.name ?? '');
  return (a: Deal, b: Deal) => +new Date(b.updatedAt) - +new Date(a.updatedAt);
});
const columns = computed(() =>
  STAGES.map((stage) => {
    const items = (deals.data.value ?? []).filter((d) => d.stage === stage).sort(sorter.value);
    return {
      stage,
      items,
      total: items.reduce((s, d) => s + d.value, 0),
      limit: shown.value[stage] ?? PAGE,
    };
  }),
);
const open = computed(() =>
  (deals.data.value ?? []).filter((d) => d.stage !== 'WON' && d.stage !== 'LOST'),
);
const summary = computed(() => ({
  pipeline: open.value.reduce((s, d) => s + d.value, 0),
  weighted: open.value.reduce((s, d) => s + d.value * STAGE_META[d.stage].probability, 0),
  won: (deals.data.value ?? []).filter((d) => d.stage === 'WON').reduce((s, d) => s + d.value, 0),
  count: open.value.length,
}));

// Drag and drop (native HTML5). The card menu and the deal sheet are the keyboard paths.
const draggingId = ref<string | null>(null);
const overStage = ref<DealStage | null>(null);
function onDragStart(e: DragEvent, d: Deal) {
  draggingId.value = d.id;
  e.dataTransfer?.setData('text/plain', d.id);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
}
function onDrop(e: DragEvent, stage: DealStage) {
  overStage.value = null;
  const id = e.dataTransfer?.getData('text/plain') || draggingId.value;
  draggingId.value = null;
  const d = deals.data.value?.find((x) => x.id === id);
  if (d && d.stage !== stage) move.mutate({ id: d.id, stage });
}

// Details sheet (?deal=<id>) and quick-add dialog (?new=1).
const selectedId = computed(() => (typeof route.query.deal === 'string' ? route.query.deal : null));
const selected = computed(() => deals.data.value?.find((d) => d.id === selectedId.value) ?? null);
const openDeal = (d: Deal) => router.replace({ query: { ...route.query, deal: d.id } });
const closeDeal = () => router.replace({ query: { ...route.query, deal: undefined } });
const createOpen = ref(route.query.new === '1');
const createStage = ref<DealStage>('LEAD');
watch(
  createOpen,
  (o) => !o && route.query.new && router.replace({ query: { ...route.query, new: undefined } }),
);
function quickAdd(stage: DealStage) {
  createStage.value = stage;
  createOpen.value = true;
}
function removeDeal(d: Deal) {
  if (!confirm(`Delete “${d.company?.name} · ${d.title}”?`)) return;
  remove.mutate(d.id);
  if (selectedId.value === d.id) closeDeal();
}
</script>

<template>
  <div>
    <PageHeader
      eyebrow="CRM"
      title="Pipeline"
      description="Drag deals between stages. Moving a deal to Won makes its owner celebrate in the office."
    >
      <Button data-testid="new-deal" @click="quickAdd('LEAD')"
        ><Plus class="size-4" /> New deal</Button
      >
    </PageHeader>

    <!-- Summary -->
    <section class="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Pipeline summary">
      <div class="surface rounded-xl px-4 py-3">
        <p class="text-[12px] text-muted-foreground">Open pipeline</p>
        <p class="tabular text-[20px] font-semibold">{{ compactMoney(summary.pipeline) }}</p>
      </div>
      <div class="surface rounded-xl px-4 py-3">
        <p class="text-[12px] text-muted-foreground">Weighted forecast</p>
        <p class="tabular text-[20px] font-semibold">{{ compactMoney(summary.weighted) }}</p>
      </div>
      <div class="surface rounded-xl px-4 py-3">
        <p class="text-[12px] text-muted-foreground">Open deals</p>
        <p class="tabular text-[20px] font-semibold">{{ summary.count }}</p>
      </div>
      <div class="surface rounded-xl px-4 py-3">
        <p class="text-[12px] text-muted-foreground">Won (all time)</p>
        <p class="tabular text-[20px] font-semibold text-success-ink">
          {{ compactMoney(summary.won) }}
        </p>
      </div>
    </section>

    <!-- Toolbar -->
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <SearchInput v-model="q" placeholder="Search deals or companies" label="Search deals" />
      <Select v-if="auth.user?.scope !== 'OWN'" v-model="owner">
        <SelectTrigger class="h-9 w-48 bg-surface" aria-label="Filter by owner"
          ><SelectValue
        /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All owners</SelectItem>
          <SelectItem v-for="e in employees.data.value" :key="e.id" :value="e.id">{{
            e.name
          }}</SelectItem>
        </SelectContent>
      </Select>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="outline" class="h-9 bg-surface"
            ><ArrowDownUp class="size-3.5" /> Sort:
            {{ { recent: 'Recent', value: 'Value', name: 'Company' }[sort] }}</Button
          >
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" class="w-44">
          <DropdownMenuLabel>Sort cards by</DropdownMenuLabel>
          <DropdownMenuRadioGroup v-model="sort">
            <DropdownMenuRadioItem value="recent">Recently updated</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="value">Highest value</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="name">Company A–Z</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <span v-if="deals.isFetching.value" class="text-[12px] text-muted-foreground">Updating…</span>
    </div>

    <!-- Board -->
    <div v-if="deals.isLoading.value" class="grid grid-cols-6 gap-3">
      <Skeleton v-for="i in 6" :key="i" class="h-[60vh] rounded-2xl" />
    </div>
    <div v-else class="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
      <section
        v-for="c in columns"
        :key="c.stage"
        class="flex max-h-[calc(100dvh-330px)] min-h-[420px] w-[272px] shrink-0 snap-start flex-col rounded-2xl bg-surface-muted/70 ring-1 ring-border/60 transition-all"
        :class="overStage === c.stage ? 'bg-lavender ring-2 ring-primary/40' : ''"
        :aria-label="`${stageLabel(c.stage)} column, ${c.items.length} deals`"
        :data-testid="`column-${c.stage}`"
        @dragover.prevent="overStage = c.stage"
        @dragleave.self="overStage = null"
        @drop.prevent="onDrop($event, c.stage)"
      >
        <header class="flex items-center gap-2 px-3 pt-3 pb-2">
          <span class="size-2 rounded-full" :class="STAGE_META[c.stage].dot" />
          <h2 class="text-[13px] font-semibold">{{ stageLabel(c.stage) }}</h2>
          <span
            class="tabular rounded-full bg-surface px-1.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border"
            >{{ c.items.length }}</span
          >
          <span class="tabular ml-auto text-[12px] text-muted-foreground">{{
            compactMoney(c.total)
          }}</span>
          <button
            type="button"
            class="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
            :aria-label="`Add deal to ${stageLabel(c.stage)}`"
            @click="quickAdd(c.stage)"
          >
            <Plus class="size-3.5" />
          </button>
        </header>
        <div class="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
          <EmptyState
            v-if="!c.items.length"
            :icon="Inbox"
            title="No deals"
            description="Drop a deal here or add one."
          />
          <DealCard
            v-for="d in c.items.slice(0, c.limit)"
            :key="d.id"
            :deal="d"
            :dragging="draggingId === d.id"
            @dragstart="onDragStart($event, d)"
            @dragend="draggingId = null"
            @open="openDeal(d)"
            @move="(s) => move.mutate({ id: d.id, stage: s })"
            @remove="removeDeal(d)"
          />
          <button
            v-if="c.items.length > c.limit"
            type="button"
            class="w-full rounded-lg py-2 text-[12px] font-medium text-muted-foreground hover:bg-surface"
            @click="shown[c.stage] = c.limit + PAGE"
          >
            Show {{ Math.min(PAGE, c.items.length - c.limit) }} more
          </button>
        </div>
      </section>
    </div>

    <DealDialog v-model:open="createOpen" :stage="createStage" />
    <DealSheet
      :deal="selected"
      @close="closeDeal"
      @move="(s) => selected && move.mutate({ id: selected.id, stage: s })"
      @remove="selected && removeDeal(selected)"
    />
  </div>
</template>
