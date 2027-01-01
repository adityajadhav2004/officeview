import { computed, type MaybeRefOrGetter, toValue } from 'vue';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { toast } from 'vue-sonner';
import { api, fetchAll, PAGE_SIZE, unwrap } from '@/api/client';
import type {
  CreateDeal,
  CreateDepartment,
  CreateTask,
  CreateUser,
  UpdateUser,
  Deal,
  DealStage,
  Office,
  Task,
  UpdateStandards,
} from '@/api/types';
import { useRangeStore } from '@/stores/range';

const onError = (what: string) => (e: Error) => toast.error(`${what}: ${e.message}`);

/** GET /office for the global range. Keeps previous data while refetching so rings never flash. */
export function useOffice() {
  const range = useRangeStore();
  return useQuery({
    queryKey: computed(() => ['office', range.from, range.to]),
    queryFn: () =>
      unwrap(api.GET('/office', { params: { query: { from: range.from, to: range.to } } })),
    placeholderData: keepPreviousData,
  });
}

export function useEmployeeMetrics(id: MaybeRefOrGetter<string | null | undefined>) {
  const range = useRangeStore();
  return useQuery({
    queryKey: computed(() => ['metrics', toValue(id), range.from, range.to]),
    queryFn: () =>
      unwrap(
        api.GET('/employees/{id}/metrics', {
          params: { path: { id: toValue(id)! }, query: { from: range.from, to: range.to } },
        }),
      ),
    enabled: computed(() => !!toValue(id)),
    placeholderData: keepPreviousData,
  });
}

export function useStandards() {
  return useQuery({ queryKey: ['standards'], queryFn: () => unwrap(api.GET('/standards')) });
}

/** Saving standards re-scores everyone: invalidate office + metrics + standards. */
export function useUpdateStandards() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateStandards) => unwrap(api.PUT('/standards', { body })),
    onSuccess: async () => {
      await Promise.all(
        ['standards', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      toast.success('Standards saved. Everyone has been re-scored.');
    },
    onError: onError('Could not save standards'),
  });
}

export function useAnalysis() {
  const range = useRangeStore();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.POST('/employees/{id}/analysis', {
          params: { path: { id } },
          body: { from: range.from, to: range.to },
        }),
      ),
    onError: onError('Analysis failed'),
  });
}

export function useEmployees() {
  return useQuery({
    queryKey: ['employees'],
    queryFn: () => unwrap(api.GET('/employees')),
    staleTime: 60_000,
  });
}

// ---------- CRM ----------
export function useDeals(
  filter: MaybeRefOrGetter<{ q?: string; companyId?: string; ownerId?: string }> = {},
) {
  return useQuery({
    queryKey: computed(() => ['deals', toValue(filter)]),
    queryFn: () =>
      fetchAll((offset) =>
        unwrap(
          api.GET('/deals', {
            params: { query: { limit: PAGE_SIZE, offset, ...toValue(filter) } },
          }),
        ),
      ),
    placeholderData: keepPreviousData,
  });
}

/** Optimistic stage change (kanban drag-and-drop). */
export function useMoveDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: DealStage }) =>
      unwrap(api.PATCH('/deals/{id}', { params: { path: { id } }, body: { stage } })),
    onMutate: async ({ id, stage }) => {
      await qc.cancelQueries({ queryKey: ['deals'] });
      const snapshots = qc.getQueriesData<Deal[]>({ queryKey: ['deals'] });
      for (const [key, data] of snapshots)
        qc.setQueryData(
          key,
          data?.map((d) => (d.id === id ? { ...d, stage } : d)),
        );
      return { snapshots };
    },
    onError: (e, _v, ctx) => {
      for (const [key, data] of ctx?.snapshots ?? []) qc.setQueryData(key, data);
      onError('Could not move deal')(e);
    },
    onSettled: () =>
      Promise.all(
        ['deals', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      ),
  });
}

export function useCreateDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDeal) => unwrap(api.POST('/deals', { body })),
    onSuccess: async () => {
      await Promise.all(
        ['deals', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      toast.success('Deal created');
    },
    onError: onError('Could not create deal'),
  });
}

export function useDeleteDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/deals/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      await Promise.all(
        ['deals', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      toast.success('Deal deleted');
    },
    onError: onError('Could not delete deal'),
  });
}

export function useContacts(filter: MaybeRefOrGetter<{ q?: string; companyId?: string }> = {}) {
  return useQuery({
    queryKey: computed(() => ['contacts', toValue(filter)]),
    queryFn: () =>
      fetchAll((offset) =>
        unwrap(
          api.GET('/contacts', {
            params: { query: { limit: PAGE_SIZE, offset, ...toValue(filter) } },
          }),
        ),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useCompanies(q: MaybeRefOrGetter<string> = '') {
  return useQuery({
    queryKey: computed(() => ['companies', toValue(q)]),
    queryFn: () =>
      fetchAll((offset) =>
        unwrap(
          api.GET('/companies', {
            params: { query: { limit: PAGE_SIZE, offset, q: toValue(q) || undefined } },
          }),
        ),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useCompany(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => ['company', toValue(id)]),
    queryFn: () => unwrap(api.GET('/companies/{id}', { params: { path: { id: toValue(id) } } })),
  });
}

export function useActivities(q: MaybeRefOrGetter<string> = '') {
  return useQuery({
    queryKey: computed(() => ['activities', toValue(q)]),
    queryFn: () =>
      unwrap(
        api.GET('/activities', { params: { query: { limit: 200, q: toValue(q) || undefined } } }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useTasks() {
  return useQuery({
    queryKey: ['tasks'],
    queryFn: () =>
      fetchAll((offset) =>
        unwrap(api.GET('/tasks', { params: { query: { limit: PAGE_SIZE, offset } } })),
      ),
  });
}

export function useToggleTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (t: Task) =>
      unwrap(
        api.PATCH('/tasks/{id}', {
          params: { path: { id: t.id } },
          body: { doneAt: t.doneAt ? null : new Date().toISOString() },
        }),
      ),
    onSuccess: () =>
      Promise.all(
        ['tasks', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      ),
    onError: onError('Could not update task'),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTask) => unwrap(api.POST('/tasks', { body })),
    onSuccess: async () => {
      await Promise.all(['tasks', 'office'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success('Task assigned');
    },
    onError: onError('Could not assign task'),
  });
}

// ---------- access management (users.manage / departments.manage) ----------
export function useUsers() {
  return useQuery({ queryKey: ['users'], queryFn: () => unwrap(api.GET('/users')) });
}
export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateUser) => unwrap(api.POST('/users', { body })),
    onSuccess: async (u) => {
      await Promise.all(
        ['users', 'office', 'employees', 'departments'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
      );
      toast.success(`${u.name} can now sign in`);
    },
    onError: onError('Could not create user'),
  });
}
export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateUser }) =>
      unwrap(api.PATCH('/users/{id}', { params: { path: { id } }, body })),
    onSuccess: async (u) => {
      await Promise.all(
        ['users', 'office', 'employees', 'departments'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
      );
      toast.success(`Access updated for ${u.name}`);
    },
    onError: onError('Could not update access'),
  });
}
export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: () => unwrap(api.GET('/departments')),
    staleTime: 60_000,
  });
}
export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDepartment) => unwrap(api.POST('/departments', { body })),
    onSuccess: async (d) => {
      await Promise.all(
        ['departments', 'office'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      toast.success(`${d.name} department created. Its office is ready in the campus.`);
    },
    onError: onError('Could not create department'),
  });
}

/** Checker approves or sends back a completed task. */
export function useReviewTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      unwrap(api.POST('/tasks/{id}/review', { params: { path: { id } }, body: { approve } })),
    onSuccess: async (_t, v) => {
      await Promise.all(
        ['tasks', 'office', 'metrics'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      toast.success(v.approve ? 'Approved' : 'Sent back to the assignee');
    },
    onError: onError('Could not review task'),
  });
}

export function useAuditLogs() {
  return useQuery({
    queryKey: ['audit'],
    queryFn: () => unwrap(api.GET('/audit-logs', { params: { query: { limit: 200 } } })),
  });
}

export type { Office };
