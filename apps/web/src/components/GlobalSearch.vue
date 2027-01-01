<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { refDebounced } from '@vueuse/core';
import {
  Briefcase,
  Contact as ContactIcon,
  CornerDownLeft,
  Moon,
  Plus,
  SlidersHorizontal,
} from '@lucide/vue';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import PersonAvatar from './app/PersonAvatar.vue';
import { useContacts, useDeals, useEmployees } from '@/composables/queries';
import { useSelectionStore } from '@/stores/selection';
import { useAuthStore } from '@/stores/auth';
import { navFor } from '@/lib/nav';
import { cycleTheme } from '@/composables/useTheme';
import { money, stageLabel } from '@/lib/format';

const open = defineModel<boolean>('open', { required: true });
const term = ref('');
const q = refDebounced(term, 200);
const router = useRouter();
const selection = useSelectionStore();
const auth = useAuthStore();

const employees = useEmployees();
const deals = useDeals(() => ({ q: q.value || undefined }));
const contacts = useContacts(() => ({ q: q.value || undefined }));

const people = computed(() =>
  (employees.data.value ?? [])
    .filter((e) => e.name.toLowerCase().includes(q.value.toLowerCase()))
    .slice(0, 5),
);
const pages = computed(() => navFor(auth.can, !!auth.user?.employeeId));
watch(open, (o) => !o && (term.value = ''));

function go(path: string) {
  open.value = false;
  void router.push(path);
}
function goEmployee(id: string) {
  if (!auth.can('office.view')) return go('/me');
  selection.select(id);
  go('/office');
}
</script>

<template>
  <CommandDialog
    v-model:open="open"
    title="Command palette"
    description="Search people, deals and contacts, or jump to a page"
  >
    <CommandInput v-model="term" placeholder="Search people, deals, contacts, or type a command…" />
    <CommandList class="max-h-[420px]">
      <CommandEmpty>No results for “{{ term }}”.</CommandEmpty>
      <CommandGroup heading="Actions">
        <CommandItem
          value="action toggle dark mode theme appearance"
          @select="((open = false), cycleTheme())"
          ><Moon class="size-4" /> Switch theme</CommandItem
        >
        <CommandItem value="action new deal create" @select="go('/crm/deals?new=1')"
          ><Plus class="size-4" /> New deal</CommandItem
        >
        <CommandItem
          v-if="auth.can('standards.edit')"
          value="action edit standards targets"
          @select="go('/office?standards=1')"
        >
          <SlidersHorizontal class="size-4" /> Edit performance standards
        </CommandItem>
      </CommandGroup>
      <CommandGroup heading="Go to">
        <CommandItem v-for="p in pages" :key="p.to" :value="`page ${p.label}`" @select="go(p.to)">
          <component :is="p.icon" class="size-4" /> {{ p.label }}
          <CornerDownLeft class="ml-auto size-3 opacity-40" />
        </CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup v-if="people.length" heading="People">
        <CommandItem
          v-for="e in people"
          :key="e.id"
          :value="`person ${e.name} ${e.title}`"
          @select="goEmployee(e.id)"
        >
          <PersonAvatar :id="e.id" :name="e.name" size="xs" /> {{ e.name }}
          <span class="ml-auto text-[12px] text-muted-foreground">{{ e.title }}</span>
        </CommandItem>
      </CommandGroup>
      <CommandGroup v-if="deals.data.value?.length" heading="Deals">
        <CommandItem
          v-for="d in deals.data.value.slice(0, 5)"
          :key="d.id"
          :value="`deal ${d.title} ${d.company?.name ?? ''} ${d.id}`"
          @select="go(`/crm/deals?deal=${d.id}`)"
        >
          <Briefcase class="size-4" /> {{ d.company?.name }} · {{ d.title }}
          <span class="ml-auto text-[12px] text-muted-foreground"
            >{{ stageLabel(d.stage) }} · {{ money(d.value) }}</span
          >
        </CommandItem>
      </CommandGroup>
      <CommandGroup v-if="contacts.data.value?.length" heading="Contacts">
        <CommandItem
          v-for="c in contacts.data.value.slice(0, 5)"
          :key="c.id"
          :value="`contact ${c.name} ${c.id}`"
          @select="go('/crm/contacts')"
        >
          <ContactIcon class="size-4" /> {{ c.name }}
          <span class="ml-auto text-[12px] text-muted-foreground">{{ c.company?.name }}</span>
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </CommandDialog>
</template>
