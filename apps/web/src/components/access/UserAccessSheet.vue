<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RotateCcw } from '@lucide/vue';
import {
  PERMISSION_KEYS,
  PERMISSIONS,
  ROLE_DEFAULTS,
  SCOPES,
  type Permission,
  type RoleKey,
  type Scope,
} from '@officeview/shared';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import PersonAvatar from '@/components/app/PersonAvatar.vue';
import { useDepartments, useUpdateUser } from '@/composables/queries';
import { useAuthStore } from '@/stores/auth';
import type { UserAccess } from '@/api/types';
import { ROLE_LABEL, SCOPE_META } from './access';

const props = defineProps<{ user: UserAccess | null }>();
const emit = defineEmits<{ close: [] }>();
const open = computed({ get: () => !!props.user, set: (v) => !v && emit('close') });
const auth = useAuthStore();
const departments = useDepartments();
const save = useUpdateUser();

const role = ref<RoleKey>('EMPLOYEE');
const departmentId = ref<string>('none');
const customScope = ref(false);
const scope = ref<Scope>('OWN');
const customPerms = ref(false);
const perms = ref<Permission[]>([]);
const disabled = ref(false);

watch(
  () => props.user,
  (u) => {
    if (!u) return;
    role.value = u.role;
    departmentId.value = u.departmentId ?? 'none';
    customScope.value = u.scope !== null;
    scope.value = u.effectiveScope;
    customPerms.value = u.permissions !== null;
    perms.value = [...u.effectivePermissions];
    disabled.value = u.disabled;
  },
  { immediate: true },
);
// While on role defaults, the preview follows the role.
watch(role, (r) => {
  if (!customScope.value) scope.value = ROLE_DEFAULTS[r].scope;
  if (!customPerms.value) perms.value = [...ROLE_DEFAULTS[r].permissions];
});
function toggle(p: Permission, on: boolean) {
  customPerms.value = true;
  perms.value = on ? [...new Set([...perms.value, p])] : perms.value.filter((x) => x !== p);
}
function resetPerms() {
  customPerms.value = false;
  perms.value = [...ROLE_DEFAULTS[role.value].permissions];
}
const isSelf = computed(() => props.user?.id === auth.user?.id);
const lockout = computed(() => isSelf.value && !perms.value.includes('users.manage'));

async function submit() {
  if (!props.user || lockout.value) return;
  await save.mutateAsync({
    id: props.user.id,
    body: {
      role: role.value,
      disabled: disabled.value,
      scope: customScope.value ? scope.value : null,
      permissions: customPerms.value ? perms.value : null,
      ...(props.user.employeeId
        ? { departmentId: departmentId.value === 'none' ? null : departmentId.value }
        : {}),
    },
  });
  emit('close');
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      side="right"
      class="gap-0 overflow-y-auto p-0 sm:max-w-lg md:!top-3 md:!right-3 md:!bottom-3 md:!h-auto md:rounded-2xl md:border"
      data-testid="user-access-sheet"
    >
      <template v-if="user">
        <SheetHeader class="border-b p-5">
          <div class="flex items-center gap-3">
            <PersonAvatar :id="user.employeeId" :name="user.name" size="lg" />
            <div class="min-w-0">
              <SheetTitle class="truncate">{{ user.name }}</SheetTitle>
              <SheetDescription class="truncate"
                >{{ user.email }}{{ user.title ? ` · ${user.title}` : '' }}</SheetDescription
              >
            </div>
          </div>
        </SheetHeader>

        <div class="space-y-6 p-5">
          <div class="grid grid-cols-2 gap-3">
            <div class="grid gap-1.5">
              <Label for="acc-role">Role</Label>
              <Select v-model="role">
                <SelectTrigger id="acc-role" class="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="(label, r) in ROLE_LABEL" :key="r" :value="r">{{
                    label
                  }}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="grid gap-1.5">
              <Label for="acc-dept">Department</Label>
              <Select v-model="departmentId" :disabled="!user.employeeId">
                <SelectTrigger id="acc-dept" class="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No department</SelectItem>
                  <SelectItem v-for="d in departments.data.value" :key="d.id" :value="d.id">{{
                    d.name
                  }}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <section>
            <div class="mb-2 flex items-center justify-between">
              <p class="text-[13px] font-semibold">What they can see</p>
              <button
                v-if="customScope"
                type="button"
                class="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground"
                @click="((customScope = false), (scope = ROLE_DEFAULTS[role].scope))"
              >
                <RotateCcw class="size-3" /> Role default
              </button>
            </div>
            <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="View scope">
              <button
                v-for="s in SCOPES"
                :key="s"
                type="button"
                role="radio"
                :aria-checked="scope === s"
                class="rounded-xl p-3 text-left ring-1 transition-all"
                :class="
                  scope === s
                    ? 'bg-lavender ring-2 ring-primary/50'
                    : 'bg-surface ring-border hover:ring-primary/30'
                "
                :data-testid="`scope-${s}`"
                @click="
                  ((scope = s), (customScope = s !== ROLE_DEFAULTS[role].scope || customScope))
                "
              >
                <p class="flex items-center gap-1.5 text-[13px] font-medium">
                  <component :is="SCOPE_META[s].icon" class="size-3.5" />{{ SCOPE_META[s].label }}
                </p>
                <p class="mt-0.5 text-[11px] text-muted-foreground">
                  {{ SCOPE_META[s].description }}
                </p>
              </button>
            </div>
          </section>

          <section>
            <div class="mb-2 flex items-center justify-between">
              <p class="text-[13px] font-semibold">Permissions</p>
              <button
                v-if="customPerms"
                type="button"
                class="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground"
                @click="resetPerms"
              >
                <RotateCcw class="size-3" /> Role defaults
              </button>
              <span v-else class="text-[11px] text-muted-foreground">role defaults</span>
            </div>
            <ul class="surface divide-y rounded-xl">
              <li v-for="p in PERMISSION_KEYS" :key="p">
                <label class="flex cursor-pointer items-start gap-3 px-4 py-3">
                  <Checkbox
                    class="mt-0.5"
                    :model-value="perms.includes(p)"
                    :data-testid="`perm-${p}`"
                    @update:model-value="(v) => toggle(p, !!v)"
                  />
                  <span>
                    <span class="block font-mono text-[12px]">{{ p }}</span>
                    <span class="block text-[12px] text-muted-foreground">{{
                      PERMISSIONS[p]
                    }}</span>
                  </span>
                </label>
              </li>
            </ul>
            <p v-if="lockout" role="alert" class="mt-2 text-[12px] text-danger-ink">
              You can't remove your own users.manage permission.
            </p>
          </section>

          <label class="surface flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3">
            <Checkbox
              class="mt-0.5"
              :model-value="disabled"
              :disabled="isSelf"
              data-testid="disable-user"
              @update:model-value="(v) => (disabled = !!v)"
            />
            <span>
              <span class="block text-[13px] font-medium">Block sign-in</span>
              <span class="block text-[12px] text-muted-foreground"
                >For people who left. Their records stay.</span
              >
            </span>
          </label>
        </div>

        <SheetFooter class="border-t p-4">
          <Button variant="ghost" @click="emit('close')">Cancel</Button>
          <Button
            :disabled="save.isPending.value || lockout"
            data-testid="save-access"
            @click="submit"
            >{{ save.isPending.value ? 'Saving…' : 'Save access' }}</Button
          >
        </SheetFooter>
      </template>
    </SheetContent>
  </Sheet>
</template>
