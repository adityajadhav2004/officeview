import { scoreBand, type ScoreBand } from '@officeview/shared';

export const money = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: n >= 1_000_000 ? 1 : 0,
    notation: n >= 1_000_000 ? 'compact' : 'standard',
  }).format(n);
export const compactMoney = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);
export const pct = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `${Math.round(n)}%`;
export const hours = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `${n.toFixed(1)}h`;
export const date = (d: string | Date | null | undefined) =>
  d
    ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';
export const shortDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
/** "3 days ago", "in 2 days", "yesterday". */
export function relative(d: string | Date | null | undefined): string {
  if (!d) return '—';
  const diff = (new Date(d).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, s] of units)
    if (Math.abs(diff) >= s) return rtf.format(Math.round(diff / s), unit);
  return 'just now';
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Ring / badge colours: green >= 85, amber 65-84, red < 65. */
export const BAND_HEX: Record<ScoreBand, string> = {
  green: '#2fb37e',
  amber: '#f0a73a',
  red: '#e5574f',
};
export const bandOf = scoreBand;
export const bandClass = (score: number) =>
  ({
    green: 'bg-success/12 text-success-ink ring-success/20',
    amber: 'bg-warning/18 text-warning-ink ring-warning/25',
    red: 'bg-danger/12 text-danger-ink ring-danger/20',
  })[scoreBand(score)];

/** Live status -> availability tone shared by HUD and the 3D status beacons. "Available" = anyone not busy. */
export const STATUS_META = {
  WORKING: { label: 'Working', detail: 'Working', tone: 'available', hex: '#34c08a' },
  ON_CALL: { label: 'Busy', detail: 'On a call', tone: 'busy', hex: '#f2a33a' },
  IDLE: { label: 'Idle', detail: 'Idle', tone: 'inactive', hex: '#a8adbd' },
  DEAL_WON: { label: 'Celebrating', detail: 'Won a deal', tone: 'celebrating', hex: '#a35cf0' },
} as const;
export const STATUS_LABEL = Object.fromEntries(
  Object.entries(STATUS_META).map(([k, v]) => [k, v.detail]),
) as Record<keyof typeof STATUS_META, string>;
export const TONE_DOT = {
  available: 'bg-available',
  busy: 'bg-busy',
  inactive: 'bg-inactive',
  celebrating: 'bg-celebrating',
} as const;

export const STAGES = ['LEAD', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'] as const;
export const stageLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
export const STAGE_META: Record<(typeof STAGES)[number], { dot: string; probability: number }> = {
  LEAD: { dot: 'bg-[oklch(0.75_0.03_270)]', probability: 0.1 },
  QUALIFIED: { dot: 'bg-[oklch(0.7_0.12_230)]', probability: 0.25 },
  PROPOSAL: { dot: 'bg-[oklch(0.62_0.17_270)]', probability: 0.5 },
  NEGOTIATION: { dot: 'bg-[oklch(0.62_0.18_300)]', probability: 0.75 },
  WON: { dot: 'bg-success', probability: 1 },
  LOST: { dot: 'bg-danger', probability: 0 },
};

/** Stable per-employee colour (soft, saturated enough to tint a robot), derived from the id. */
export function tintFor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hues = [222, 252, 280, 312, 340, 18, 38, 160, 186, 204];
  // Comma syntax: three.js Color does not parse the space-separated CSS form.
  return `hsl(${hues[h % hues.length]}, 68%, 58%)`;
}

export const WORKLOAD_META = {
  light: { label: 'Light', cls: 'bg-success/12 text-success-ink' },
  balanced: { label: 'Balanced', cls: 'bg-surface-muted text-muted-foreground' },
  heavy: { label: 'Heavy', cls: 'bg-warning/18 text-warning-ink' },
} as const;
