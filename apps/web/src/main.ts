import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import './style.css';
import 'vue-sonner/style.css';
import App from './App.vue';
import { initTheme } from './composables/useTheme';

initTheme();
import { router } from './router';
import { setOnAuthLost } from './api/client';
import { useAuthStore } from './stores/auth';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.use(VueQueryPlugin, {
  queryClient: new QueryClient({
    defaultOptions: {
      queries: { staleTime: 15_000, retry: (n, e) => n < 1 && !String(e).includes('40') },
    },
  }),
});

setOnAuthLost(() => {
  useAuthStore(pinia).logout();
  void router.push('/login');
});

app.mount('#app');
