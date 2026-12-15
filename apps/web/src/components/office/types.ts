import type { SceneEmployee } from './OfficeContents.vue';
import type { Workload } from '@/api/types';

/** Scene employee plus HUD-only fields. */
export type HudEmployee = SceneEmployee & {
  title?: string;
  team?: string;
  trend?: 'up' | 'down' | 'flat' | string;
  workload?: Workload;
};
