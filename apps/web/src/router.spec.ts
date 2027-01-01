import { describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { api, tokenStore } from '@/api/client';
import { router } from './router';

// Only the landing path matters here, so the pages are stand-ins.
const { page } = vi.hoisted(() => ({ page: () => ({ default: { render: () => null } }) }));
vi.mock('@/components/AppLayout.vue', page);
vi.mock('@/views/OfficeView.vue', page);
vi.mock('@/views/MeView.vue', page);

describe('opening the app', () => {
  it('sends someone with office access to the office, even before the user has loaded', async () => {
    setActivePinia(createPinia());
    tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    vi.spyOn(api, 'GET').mockResolvedValue({
      data: { permissions: ['office.view'], employeeId: null },
      response: { ok: true },
    } as never);

    await router.push('/');

    expect(router.currentRoute.value.path).toBe('/office');
  });
});
