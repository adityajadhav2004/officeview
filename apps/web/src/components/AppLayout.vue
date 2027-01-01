<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import TopBar from './TopBar.vue';
import { useAuthStore } from '@/stores/auth';
import { useLive } from '@/composables/useLive';
import { navFor } from '@/lib/nav';
import { zen } from '@/composables/useZen';

const auth = useAuthStore();
const route = useRoute();
const live = useLive();
onMounted(live.connect);
onUnmounted(live.disconnect);

const immersive = computed(() => route.path === '/office');
const zenOn = computed(() => immersive.value && zen.value);
const nav = computed(() => navFor(auth.can, !!auth.user?.employeeId));
</script>

<template>
  <div class="relative flex h-dvh flex-col">
    <Transition
      enter-active-class="transition-opacity duration-300"
      leave-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <TopBar v-show="!zenOn" :immersive="immersive" />
    </Transition>
    <main
      id="main"
      class="relative min-h-0 flex-1"
      :class="immersive ? 'absolute inset-0' : 'overflow-y-auto'"
      :style="
        immersive ? undefined : { background: 'var(--app-bg)', backgroundAttachment: 'fixed' }
      "
    >
      <div v-if="!immersive" class="mx-auto w-full max-w-[1400px] px-4 pt-6 pb-24 md:px-8 md:pb-10">
        <RouterView v-slot="{ Component }">
          <Transition enter-active-class="animate-fade-up" mode="out-in"
            ><component :is="Component"
          /></Transition>
        </RouterView>
      </div>
      <RouterView v-else />
    </main>

    <!-- Mobile tab bar -->
    <nav
      v-show="!zenOn"
      aria-label="Main"
      class="glass fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-2xl p-1 md:hidden"
    >
      <RouterLink
        v-for="n in nav.slice(0, 5)"
        :key="n.to"
        :to="n.to"
        class="flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-muted-foreground"
        active-class="bg-surface text-foreground shadow-xs"
      >
        <component :is="n.icon" class="size-4" />{{ n.label.split(' ')[0] }}
      </RouterLink>
    </nav>
  </div>
</template>
