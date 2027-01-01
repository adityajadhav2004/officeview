import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api, ApiError, tokenStore, unwrap } from '@/api/client';
import type { Me } from '@/api/types';
import type { Permission } from '@officeview/shared';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<Me | null>(null);
  const loaded = ref(false);

  const isAuthenticated = computed(() => !!user.value);
  const role = computed(() => user.value?.role ?? null);
  /** Effective permission check (role default or per-user override set by IT). */
  const can = (p: Permission) => !!user.value?.permissions.includes(p);
  /** Where to land after login: the office if allowed, else the personal dashboard. */
  const home = computed(() => (can('office.view') ? '/office' : '/me'));

  async function login(email: string, password: string) {
    const res = await unwrap(api.POST('/auth/login', { body: { email, password } }));
    tokenStore.set({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    user.value = res.user;
    loaded.value = true;
  }

  /** Restores the session from stored tokens (once per page load). */
  async function load() {
    if (loaded.value) return;
    loaded.value = true;
    if (!tokenStore.get()) return;
    try {
      user.value = await unwrap(api.GET('/auth/me'));
    } catch (e) {
      // Anything but "not signed in" (API restarting, no network) keeps the session and retries later.
      if (e instanceof ApiError && e.status === 401) tokenStore.set(null);
      else loaded.value = false;
    }
  }

  function logout() {
    tokenStore.set(null);
    // A full page load drops every in-memory copy of this user's data: query cache, live feed, socket.
    window.location.assign('/login');
  }

  const accessToken = () => tokenStore.get()?.accessToken ?? null;

  return { user, loaded, isAuthenticated, role, can, home, login, load, logout, accessToken };
});
