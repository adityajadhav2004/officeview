<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowRight, Boxes, ShieldCheck, Sparkles } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const email = ref('ceo@officeview.dev');
const password = ref('password123');
const error = ref('');
const busy = ref(false);
const DEMO = [
  { email: 'ceo@officeview.dev', label: 'CEO', who: 'Alex Morgan' },
  { email: 'maya@officeview.dev', label: 'Manager', who: 'Maya Patel' },
  { email: 'ravi@officeview.dev', label: 'IT head', who: 'Ravi Iyer' },
  { email: 'sam@officeview.dev', label: 'Employee', who: 'Sam Chen' },
];

async function submit() {
  busy.value = true;
  error.value = '';
  try {
    await auth.login(email.value, password.value);
    const next = typeof route.query.next === 'string' ? route.query.next : auth.home;
    await router.push(next);
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
    <section
      class="relative hidden overflow-hidden p-12 lg:flex lg:flex-col"
      style="
        background:
          radial-gradient(800px 500px at 20% 10%, oklch(0.93 0.05 290), transparent 60%),
          radial-gradient(700px 500px at 90% 90%, oklch(0.93 0.05 240), transparent 60%),
          oklch(0.975 0.006 85);
      "
    >
      <div class="flex items-center gap-2">
        <img src="/favicon.svg" alt="" class="size-7" /><span class="text-[16px] font-semibold"
          >OfficeView</span
        >
      </div>
      <div class="my-auto max-w-md animate-fade-up">
        <h1 class="text-[40px] leading-[1.1] font-semibold tracking-tight">
          Your whole company, in one living office.
        </h1>
        <p class="mt-4 text-[15px] text-muted-foreground">
          A CRM with a 3D office on top. See who is on a call, who is closing, and who needs
          support, scored against the standards you set.
        </p>
        <ul class="mt-8 space-y-3 text-[14px]">
          <li class="flex items-center gap-3">
            <span class="glass grid size-8 place-items-center rounded-lg"
              ><Boxes class="size-4 text-primary" /></span
            >Live isometric office with every teammate
          </li>
          <li class="flex items-center gap-3">
            <span class="glass grid size-8 place-items-center rounded-lg"
              ><Sparkles class="size-4 text-primary" /></span
            >Evidence-based AI performance analysis
          </li>
          <li class="flex items-center gap-3">
            <span class="glass grid size-8 place-items-center rounded-lg"
              ><ShieldCheck class="size-4 text-primary" /></span
            >Outcome-based, privacy-first, fully audited
          </li>
        </ul>
      </div>
    </section>

    <section class="flex items-center justify-center p-6">
      <div class="w-full max-w-sm animate-fade-up">
        <div class="mb-8 flex items-center gap-2 lg:hidden">
          <img src="/favicon.svg" alt="" class="size-7" /><span class="text-[16px] font-semibold"
            >OfficeView</span
          >
        </div>
        <h2 class="text-[24px] font-semibold">Welcome back</h2>
        <p class="mt-1 text-[14px] text-muted-foreground">Sign in to your workspace.</p>

        <form class="mt-8 space-y-4" @submit.prevent="submit">
          <div class="space-y-1.5">
            <Label for="email">Email</Label>
            <Input
              id="email"
              v-model="email"
              type="email"
              autocomplete="username"
              required
              class="h-10"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="password">Password</Label>
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              required
              class="h-10"
            />
          </div>
          <p
            v-if="error"
            role="alert"
            class="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger-ink"
          >
            {{ error }}
          </p>
          <Button type="submit" class="h-10 w-full" :disabled="busy"
            >{{ busy ? 'Signing in…' : 'Sign in' }} <ArrowRight v-if="!busy" class="size-4"
          /></Button>
        </form>

        <div class="mt-8">
          <p class="eyebrow mb-2">Demo accounts · password123</p>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              v-for="d in DEMO"
              :key="d.email"
              type="button"
              class="surface lift rounded-xl px-2 py-2 text-left"
              :class="email === d.email ? 'ring-2 ring-primary/40' : ''"
              @click="((email = d.email), (password = 'password123'))"
            >
              <p class="text-[12px] font-semibold">{{ d.label }}</p>
              <p class="truncate text-[11px] text-muted-foreground">{{ d.who }}</p>
            </button>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>
