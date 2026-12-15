import { ref } from 'vue';

export type ThemeMode = 'light' | 'dark' | 'system';
const KEY = 'officeview.theme';
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export const themeMode = ref<ThemeMode>(
  (typeof localStorage !== 'undefined' && (localStorage.getItem(KEY) as ThemeMode)) || 'system',
);
export const isDark = ref(false);

function apply() {
  isDark.value = themeMode.value === 'dark' || (themeMode.value === 'system' && !!media?.matches);
  document.documentElement.classList.toggle('dark', isDark.value);
  document.documentElement.style.colorScheme = isDark.value ? 'dark' : 'light';
}

/** Call once before mounting (avoids a flash of the wrong theme). */
export function initTheme() {
  apply();
  media?.addEventListener('change', apply);
}
export function setTheme(mode: ThemeMode) {
  themeMode.value = mode;
  localStorage.setItem(KEY, mode);
  apply();
}
/** light -> dark -> system -> light */
export function cycleTheme() {
  setTheme(themeMode.value === 'light' ? 'dark' : themeMode.value === 'dark' ? 'system' : 'light');
}
