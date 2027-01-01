import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import type { Permission } from '@officeview/shared';

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean;
    /** permission needed to open the page (the API enforces the same) */
    permission?: Permission;
  }
}

const routes: RouteRecordRaw[] = [
  { path: '/login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('@/components/AppLayout.vue'),
    children: [
      // Not `redirect`: that runs before the guard below has loaded the user.
      { path: '', component: { render: () => null }, beforeEnter: () => useAuthStore().home },
      {
        path: 'office',
        component: () => import('@/views/OfficeView.vue'),
        meta: { permission: 'office.view' },
      },
      { path: 'crm/deals', component: () => import('@/views/DealsView.vue') },
      { path: 'crm/contacts', component: () => import('@/views/ContactsView.vue') },
      { path: 'crm/companies', component: () => import('@/views/CompaniesView.vue') },
      {
        path: 'crm/companies/:id',
        component: () => import('@/views/CompanyView.vue'),
        props: true,
      },
      { path: 'crm/activities', component: () => import('@/views/ActivitiesView.vue') },
      { path: 'crm/tasks', component: () => import('@/views/TasksView.vue') },
      { path: 'me', component: () => import('@/views/MeView.vue') },
      {
        path: 'people/:id',
        component: () => import('@/views/PersonView.vue'),
        props: true,
        meta: { permission: 'office.view' },
      },
      {
        path: 'settings/access',
        component: () => import('@/views/AccessView.vue'),
        meta: { permission: 'users.manage' },
      },
      {
        path: 'audit',
        component: () => import('@/views/AuditView.vue'),
        meta: { permission: 'audit.view' },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

export const router = createRouter({ history: createWebHistory(), routes });

/** Guard: unauthenticated -> /login; missing permission -> the user's home. The API enforces the same rules. */
router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.load();
  if (to.meta.public) return auth.isAuthenticated && to.path === '/login' ? '/' : true;
  if (!auth.isAuthenticated) return { path: '/login', query: { next: to.fullPath } };
  const needed = to.matched.map((r) => r.meta.permission).filter((p): p is Permission => !!p);
  if (needed.some((p) => !auth.can(p))) return auth.home === to.path ? '/me' : auth.home;
  return true;
});
