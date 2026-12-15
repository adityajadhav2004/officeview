<script setup lang="ts">
import { computed } from 'vue';
import { TresCanvas } from '@tresjs/core';
import OfficeContents, { type SceneDepartment, type SceneEmployee } from './OfficeContents.vue';
import { activityLabels, environment, officeLabels, screenLabels } from './sceneState';
import { useQuality } from '@/composables/useQuality';
import { useSelection } from '@/composables/useSelection';
import { useCameraFly } from '@/composables/useCameraFly';
import { BAND_HEX, bandOf, STATUS_META, TONE_DOT } from '@/lib/format';

const props = defineProps<{
  employees: SceneEmployee[];
  departments?: SceneDepartment[];
  activeDepartmentId?: string | null;
  perf?: boolean;
}>();
const emit = defineEmits<{ selectDepartment: [id: string] }>();
const ids = computed(() => props.employees.map((e) => e.id));
const sel = useSelection(ids);
const cam = useCameraFly();
const quality = useQuality();

const labels = computed(() =>
  [...screenLabels.entries()]
    .map(([id, pos]) => ({
      id,
      pos,
      e: props.employees.find((x) => x.id === id),
      selected: id === sel.selectedId.value,
    }))
    .filter((l) => l.e),
);

/** Keyboard access: arrows move between people, Esc clears, +/- zoom, [ ] rotate, 0 resets. */
function onKey(e: KeyboardEvent) {
  const map: Record<string, () => void> = {
    ArrowRight: sel.next,
    ArrowDown: sel.next,
    ArrowLeft: sel.prev,
    ArrowUp: sel.prev,
    Escape: sel.clear,
    '+': () => cam.zoomBy(1.2),
    '=': () => cam.zoomBy(1.2),
    '-': () => cam.zoomBy(1 / 1.2),
    '[': () => cam.rotate(-1),
    ']': () => cam.rotate(1),
    '0': cam.reset,
  };
  const fn = map[e.key];
  if (fn) {
    e.preventDefault();
    fn();
  }
}
const selectedName = computed(
  () => props.employees.find((e) => e.id === sel.selectedId.value)?.name,
);
</script>

<template>
  <div
    class="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    tabindex="0"
    role="application"
    aria-roledescription="3D office"
    aria-label="3D office. Arrow keys move between people, Escape clears, plus and minus zoom, brackets rotate, 0 resets the view."
    data-testid="office-scene"
    @keydown="onKey"
  >
    <!-- Soft neutral environment behind a transparent canvas (theme-aware) -->
    <div class="absolute inset-0 -z-0" style="background: var(--scene-bg)" aria-hidden="true" />
    <!-- Remounted when the quality tier changes (antialias / dpr / shadows need a new context). -->
    <TresCanvas
      :key="quality.tier.value"
      class="relative"
      :alpha="true"
      :clear-alpha="0"
      :dpr="quality.settings.value.dpr"
      :shadows="quality.settings.value.shadows"
      :antialias="quality.settings.value.antialias"
      render-mode="manual"
      power-preference="high-performance"
    >
      <TresOrthographicCamera :position="[20, 20, 20]" :near="0.1" :far="200" />
      <OfficeContents
        :employees="employees"
        :departments="departments"
        :active-department-id="activeDepartmentId"
        :perf="perf"
      />
    </TresCanvas>

    <!-- One clickable name chip per department office (campus view) -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden">
      <button
        v-for="[id, o] in officeLabels"
        :key="`office-${id}`"
        type="button"
        class="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap shadow-md transition-all hover:scale-105"
        :class="o.active ? 'bg-foreground text-background' : 'glass text-foreground'"
        :style="{ left: `${o.x}px`, top: `${o.y}px` }"
        :aria-label="`Go to the ${o.name} office`"
        @click="emit('selectDepartment', id)"
      >
        <span class="size-2 rounded-full" :style="{ background: o.color }" />{{ o.name }}
        <span class="tabular font-normal opacity-60">{{ o.count }}</span>
      </button>
    </div>
    <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        v-for="[id, a] in activityLabels"
        :key="`act-${id}`"
        class="glass absolute flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-foreground/80"
        :style="{ left: `${a.x}px`, top: `${a.y}px` }"
      >
        <span
          class="size-1.5 rounded-full"
          :class="
            {
              coffee: 'bg-warning',
              standup: 'bg-primary',
              'task-give': 'bg-celebrating',
              'task-get': 'bg-celebrating',
            }[a.kind]
          "
        />{{ a.text }}
      </div>
      <div
        v-for="l in labels"
        :key="l.id"
        class="absolute flex -translate-x-1/2 -translate-y-full items-center gap-2 rounded-full py-1 pr-3 pl-1.5 text-[12px] font-medium whitespace-nowrap shadow-md transition-opacity"
        :class="l.selected ? 'bg-foreground text-background' : 'glass text-foreground'"
        :style="{ left: `${l.pos.x}px`, top: `${l.pos.y}px` }"
      >
        <span
          class="tabular grid h-5 min-w-7 place-items-center rounded-full px-1.5 text-[11px] font-semibold text-white"
          :style="{ background: BAND_HEX[bandOf(l.e!.score)] }"
        >
          {{ l.e!.score }}
        </span>
        {{ l.e!.name }}
        <span class="flex items-center gap-1 text-[11px] opacity-70">
          <span class="size-1.5 rounded-full" :class="TONE_DOT[STATUS_META[l.e!.status].tone]" />{{
            STATUS_META[l.e!.status].detail
          }}
        </span>
      </div>
    </div>
    <p class="sr-only" aria-live="polite">{{ selectedName ? `Selected ${selectedName}` : '' }}</p>
  </div>
</template>
