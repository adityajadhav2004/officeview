<script setup lang="ts">
import { ref } from 'vue';
import { useEventListener } from '@vueuse/core';
import {
  EyeOff,
  Expand,
  Focus,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from '@lucide/vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCameraFly } from '@/composables/useCameraFly';
import { useQuality } from '@/composables/useQuality';
import { sceneActions } from './sceneState';
import { toggleZen } from '@/composables/useZen';

const props = defineProps<{
  fullscreenTarget?: HTMLElement | null;
  orientation?: 'vertical' | 'horizontal';
}>();
const cam = useCameraFly();
const quality = useQuality();
const isFull = ref(false);
useEventListener(document, 'fullscreenchange', () => (isFull.value = !!document.fullscreenElement));
async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await (props.fullscreenTarget ?? document.documentElement).requestFullscreen?.();
}
const canFullscreen =
  typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;
</script>

<template>
  <div
    class="glass flex rounded-2xl p-1"
    :class="orientation === 'horizontal' ? 'flex-row items-center' : 'flex-col'"
    role="toolbar"
    aria-label="Camera controls"
    :aria-orientation="orientation ?? 'vertical'"
  >
    <template
      v-for="(g, gi) in [
        [
          { label: 'Zoom in', kbd: '+', icon: Plus, run: () => cam.zoomBy(1.25) },
          { label: 'Zoom out', kbd: '−', icon: Minus, run: () => cam.zoomBy(0.8) },
        ],
        [
          { label: 'Rotate left', kbd: '[', icon: RotateCcw, run: () => cam.rotate(-1) },
          { label: 'Rotate right', kbd: ']', icon: RotateCw, run: () => cam.rotate(1) },
        ],
        [
          { label: 'Focus office', kbd: 'F', icon: Focus, run: () => sceneActions.focusOffice() },
          { label: 'Reset camera', kbd: '0', icon: Expand, run: cam.reset },
          { label: 'Zen mode', kbd: 'Z', icon: EyeOff, run: () => toggleZen(true) },
        ],
      ]"
      :key="gi"
    >
      <div
        v-if="gi"
        :class="
          orientation === 'horizontal' ? 'mx-1 h-5 w-px bg-border' : 'mx-2 my-1 h-px bg-border'
        "
      />
      <Tooltip v-for="b in g" :key="b.label">
        <TooltipTrigger as-child>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-surface hover:text-foreground active:scale-95"
            :aria-label="b.label"
            @click="b.run"
          >
            <component :is="b.icon" class="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent :side="orientation === 'horizontal' ? 'top' : 'right'"
          >{{ b.label }} <kbd class="ml-1 opacity-60">{{ b.kbd }}</kbd></TooltipContent
        >
      </Tooltip>
    </template>
    <div
      :class="orientation === 'horizontal' ? 'mx-1 h-5 w-px bg-border' : 'mx-2 my-1 h-px bg-border'"
    />
    <Tooltip v-if="canFullscreen">
      <TooltipTrigger as-child>
        <button
          type="button"
          class="grid size-9 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
          :aria-label="isFull ? 'Exit fullscreen' : 'Fullscreen'"
          @click="toggleFullscreen"
        >
          <component :is="isFull ? Minimize2 : Maximize2" class="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent :side="orientation === 'horizontal' ? 'top' : 'right'">{{
        isFull ? 'Exit fullscreen' : 'Fullscreen'
      }}</TooltipContent>
    </Tooltip>
    <Tooltip>
      <TooltipTrigger as-child>
        <button
          type="button"
          class="grid h-9 min-w-9 place-items-center rounded-xl px-1 text-[10px] font-semibold tracking-wide text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
          :aria-label="`Graphics quality: ${quality.tier.value === 'high' ? 'high' : 'battery saver'}. Click to switch.`"
          data-testid="quality-toggle"
          @click="quality.set(quality.tier.value === 'high' ? 'low' : 'high')"
        >
          {{ quality.tier.value === 'high' ? 'HD' : 'LITE' }}
        </button>
      </TooltipTrigger>
      <TooltipContent :side="orientation === 'horizontal' ? 'top' : 'right'">
        {{
          quality.tier.value === 'high'
            ? 'High quality (shadows, full-rate animation)'
            : 'Battery saver (no shadows, 30 Hz animation)'
        }}
        <span v-if="quality.autoDowngraded.value" class="block opacity-70"
          >Switched automatically to keep it smooth</span
        >
      </TooltipContent>
    </Tooltip>
  </div>
</template>
