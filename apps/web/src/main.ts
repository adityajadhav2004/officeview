import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import './style.css';
import 'vue-sonner/style.css';
import App from './App.vue';
import { initTheme } from './composables/useTheme';

initTheme();
import { router } from './router';
import { ApiError, setOnAuthLost } from './api/client';
import { useAuthStore } from './stores/auth';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.use(VueQueryPlugin, {
  queryClient: new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // 4xx answers will not change on a second try.
        retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status < 500),
      },
    },
  }),
});

setOnAuthLost(() => useAuthStore(pinia).logout());

app.mount('#app');
