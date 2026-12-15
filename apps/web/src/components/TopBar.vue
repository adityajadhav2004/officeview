<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Bell,
  ChevronDown,
  LogOut,
  Monitor,
  Moon,
  Search,
  Sun,
  Trophy,
  UserRound,
} from '@lucide/vue';
import { cycleTheme, setTheme, themeMode } from '@/composables/useTheme';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import PersonAvatar from './app/PersonAvatar.vue';
import EmptyState from './app/EmptyState.vue';
import GlobalSearch from './GlobalSearch.vue';
import { useAuthStore } from '@/stores/auth';
import { liveConnected, notifications, useLive } from '@/composables/useLive';
import { navFor } from '@/lib/nav';
import { relative } from '@/lib/format';

defineProps<{ immersive: boolean }>();
const auth = useAuthStore();
const router = useRouter();
const live = useLive();
const searchOpen = ref(false);
const seen = ref(0);
const unread = computed(() => Math.max(0, notifications.value.length - seen.value));
const nav = computed(() => navFor(auth.can));

const now = ref(new Date());
let timer: ReturnType<typeof setInterval>;
const onKey = (e: KeyboardEvent) => {
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    searchOpen.value = true;
  }
};
onMounted(() => {
  timer = setInterval(() => (now.value = new Date()), 1000);
  window.addEventListener('keydown', onKey);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener('keydown', onKey);
});
const clock = computed(() =>
  now.value.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
);
const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

function logout() {
  live.disconnect();
  auth.logout();
  void router.push('/login');
}
</script>

<template>
  <header
    class="z-30 flex h-16 shrink-0 items-center gap-3 px-3 md:px-5"
    :class="
      immersive
        ? 'pointer-events-none absolute inset-x-0 top-0'
        : 'sticky top-0 border-b border-border/60 bg-background/80 backdrop-blur-xl'
    "
  >
    <a href="#main" class="pointer-events-auto sr-only focus:not-sr-only">Skip to content</a>

    <RouterLink
      to="/"
      class="pointer-events-auto flex items-center gap-2 rounded-xl pr-2"
      :class="immersive ? 'glass px-2.5 py-1.5' : ''"
      aria-label="OfficeView home"
    >
      <img src="/favicon.svg" alt="" class="size-6" />
      <span class="hidden text-[15px] font-semibold tracking-tight sm:inline">OfficeView</span>
    </RouterLink>

    <nav aria-label="Main" class="pointer-events-auto hidden min-w-0 md:block">
      <ul
        class="flex items-center gap-0.5 overflow-x-auto rounded-xl p-1"
        :class="immersive ? 'glass' : 'bg-surface-muted'"
      >
        <li v-for="n in nav" :key="n.to">
          <RouterLink
            :to="n.to"
            class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
            active-class="bg-surface !text-foreground shadow-sm"
          >
            <component :is="n.icon" class="size-3.5" />
            <span class="hidden 2xl:inline">{{ n.label }}</span>
            <span v-if="$route.path.startsWith(n.to)" class="2xl:hidden">{{ n.label }}</span>
          </RouterLink>
        </li>
      </ul>
    </nav>

    <div class="pointer-events-auto ml-auto flex items-center gap-1.5">
      <button
        type="button"
        class="hidden h-9 w-48 items-center gap-2 rounded-xl px-3 text-[13px] whitespace-nowrap text-muted-foreground transition-shadow hover:shadow-sm xl:flex"
        :class="immersive ? 'glass' : 'surface'"
        aria-label="Open command palette"
        @click="searchOpen = true"
      >
        <Search class="size-3.5" />
        <span class="flex-1 text-left">Search…</span>
        <kbd class="rounded-md border bg-surface-muted px-1.5 font-sans text-[10px]"
          >{{ isMac ? '⌘' : 'Ctrl' }} K</kbd
        >
      </button>
      <Button
        variant="ghost"
        size="icon"
        class="xl:hidden"
        :class="immersive ? 'glass' : ''"
        aria-label="Search"
        @click="searchOpen = true"
      >
        <Search class="size-4" />
      </Button>
      <GlobalSearch v-model:open="searchOpen" />

      <div
        class="hidden h-9 items-center gap-2 rounded-xl px-3 text-[12px] font-medium sm:flex"
        :class="immersive ? 'glass' : 'surface'"
        role="status"
        :aria-label="liveConnected ? 'Live updates connected' : 'Live updates offline'"
        data-testid="live-badge"
      >
        <span class="relative flex size-2">
          <span
            v-if="liveConnected"
            class="absolute inset-0 animate-ping rounded-full bg-available opacity-60"
          />
          <span
            class="relative size-2 rounded-full"
            :class="liveConnected ? 'bg-available' : 'bg-inactive'"
          />
        </span>
        <span :class="liveConnected ? 'text-success-ink' : 'text-muted-foreground'">{{
          liveConnected ? 'Live' : 'Offline'
        }}</span>
        <span class="tabular text-muted-foreground">{{ clock }}</span>
      </div>

      <Button
        variant="ghost"
        size="icon"
        class="size-9 rounded-xl"
        :class="immersive ? 'glass' : ''"
        :aria-label="`Theme: ${themeMode}. Switch theme`"
        :title="`Theme: ${themeMode}`"
        data-testid="theme-toggle"
        @click="cycleTheme"
      >
        <component
          :is="themeMode === 'dark' ? Moon : themeMode === 'light' ? Sun : Monitor"
          class="size-4"
        />
      </Button>

      <Popover @update:open="(o: boolean) => o && (seen = notifications.length)">
        <PopoverTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="relative size-9 rounded-xl"
            :class="immersive ? 'glass' : ''"
            :aria-label="`Notifications (${unread} unread)`"
          >
            <Bell class="size-4" />
            <span
              v-if="unread"
              class="absolute top-2 right-2 size-2 rounded-full bg-danger ring-2 ring-background"
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" class="w-80 p-0">
          <div class="flex items-center justify-between border-b px-4 py-3">
            <p class="text-[13px] font-semibold">Notifications</p>
            <span class="text-[11px] text-muted-foreground">live</span>
          </div>
          <EmptyState
            v-if="!notifications.length"
            :icon="Trophy"
            title="All quiet"
            description="Deal wins show up here the moment they happen."
          />
          <ul v-else class="max-h-80 overflow-y-auto p-1">
            <li
              v-for="n in notifications"
              :key="n.id"
              class="flex items-start gap-3 rounded-lg px-3 py-2 hover:bg-accent"
            >
              <span
                class="mt-0.5 grid size-7 place-items-center rounded-lg bg-celebrating/12 text-celebrating"
                ><Trophy class="size-3.5"
              /></span>
              <div class="min-w-0">
                <p class="text-[13px]">{{ n.text }}</p>
                <time class="text-[11px] text-muted-foreground">{{ relative(n.at) }}</time>
              </div>
            </li>
          </ul>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <button
            type="button"
            class="flex h-9 items-center gap-2 rounded-xl pr-2 pl-1"
            :class="immersive ? 'glass' : 'hover:bg-accent'"
            aria-label="User menu"
            data-testid="user-menu"
          >
            <PersonAvatar :id="auth.user?.employeeId" :name="auth.user?.name ?? '?'" size="sm" />
            <span class="hidden text-left leading-tight whitespace-nowrap 2xl:block">
              <span class="block text-[13px] font-medium">{{ auth.user?.name }}</span>
              <span class="block text-[11px] text-muted-foreground capitalize">{{
                auth.user?.role.toLowerCase()
              }}</span>
            </span>
            <ChevronDown class="size-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-56">
          <DropdownMenuLabel class="font-normal">
            <p class="text-[13px] font-medium">{{ auth.user?.name }}</p>
            <p class="text-[12px] text-muted-foreground">{{ auth.user?.email }}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel class="text-[11px] font-medium text-muted-foreground"
            >Appearance</DropdownMenuLabel
          >
          <DropdownMenuItem
            v-for="m in ['light', 'dark', 'system'] as const"
            :key="m"
            class="capitalize"
            @select.prevent="setTheme(m)"
          >
            <component :is="m === 'dark' ? Moon : m === 'light' ? Sun : Monitor" class="size-4" />
            {{ m }}
            <span v-if="themeMode === m" class="ml-auto text-primary">●</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem @select="router.push('/me')"
            ><UserRound class="size-4" /> My dashboard</DropdownMenuItem
          >
          <DropdownMenuItem @select="logout"><LogOut class="size-4" /> Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </header>
</template>
