import { reactive, ref } from 'vue';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/vue-query';
import { toast } from 'vue-sonner';
import { SOCKET_EVENTS } from '@officeview/shared';
import { api, API_URL, tokenStore } from '@/api/client';
import type { LiveStatus } from '@/api/types';

/** Live presence pushed over socket.io; overrides the status in the /office payload. */
export const liveStatus = reactive(new Map<string, LiveStatus>());
export const liveConnected = ref(false);
export const notifications = ref<{ id: number; text: string; at: Date }[]>([]);
/** Rolling feed of live status changes (newest first) for the Live Activity widget. */
export const liveFeed = ref<{ id: number; employeeId: string; status: LiveStatus; at: Date }[]>([]);

let socket: Socket | null = null;
let seq = 0;

export function useLive() {
  const qc = useQueryClient();

  function connect() {
    if (socket) return;
    socket = io(API_URL, {
      auth: (cb) => cb({ token: tokenStore.get()?.accessToken ?? '' }),
      transports: ['websocket'],
    });
    socket.on('connect', () => (liveConnected.value = true));
    socket.on('disconnect', (reason) => {
      liveConnected.value = false;
      // socket.io does not retry when the server closes the socket (expired token, access changed).
      // /auth/me refreshes the token, or signs the user out if they no longer have access.
      if (reason !== 'io server disconnect') return;
      setTimeout(() => {
        void api
          .GET('/auth/me')
          .catch(() => undefined)
          .then(() => socket?.connect());
      }, 2000);
    });
    socket.on(SOCKET_EVENTS.status, (e: { employeeId: string; status: LiveStatus }) => {
      if (liveStatus.get(e.employeeId) !== e.status) {
        liveFeed.value = [
          { id: ++seq, employeeId: e.employeeId, status: e.status, at: new Date() },
          ...liveFeed.value,
        ].slice(0, 30);
      }
      liveStatus.set(e.employeeId, e.status);
      if (e.status === 'DEAL_WON') pushNotification('A deal was just won 🎉', e.employeeId);
    });
    socket.on(SOCKET_EVENTS.rescored, () => {
      void qc.invalidateQueries({ queryKey: ['office'] });
      void qc.invalidateQueries({ queryKey: ['metrics'] });
      void qc.invalidateQueries({ queryKey: ['standards'] });
      toast.info('Standards were updated. Scores refreshed.');
    });
  }

  function disconnect() {
    socket?.disconnect();
    socket = null;
    liveConnected.value = false;
  }

  return { connect, disconnect };
}

function pushNotification(text: string, _employeeId: string) {
  notifications.value = [{ id: ++seq, text, at: new Date() }, ...notifications.value].slice(0, 20);
}
