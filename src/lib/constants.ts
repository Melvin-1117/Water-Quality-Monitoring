import type { Node, NodeStatus, ParameterThreshold, WaterParameter } from '@/types';

export type ParameterSeverity = 'normal' | 'warning' | 'critical';

export const POLL_INTERVAL_MS = 3_000;
export const TREND_WINDOW_MINUTES = 15;
const OFFLINE_THRESHOLD_MS = 15 * 60 * 1000;
export const DO_THRESHOLD_MG_L = 5.0;

export const PARAMETER_LABELS: Record<string, string> = {
  ph: 'pH',
  dissolved_oxygen: 'Dissolved oxygen',
  turbidity: 'Turbidity',
  temperature: 'Temperature',
  connectivity: 'Connectivity',
  general: 'General',
};

export function getParameterLabel(parameter?: string | null): string {
  if (!parameter) return 'General';
  return PARAMETER_LABELS[parameter] ?? parameter;
}

export const SERIES_COLORS = ['#0B6670', '#B84214', '#4B5563', '#8A5A00'];

export const PARAMETER_ORDER: WaterParameter[] = [
  'dissolved_oxygen',
  'ph',
  'turbidity',
  'temperature',
];

export const PARAMETER_THRESHOLDS: Record<WaterParameter, ParameterThreshold> = {
  ph: {
    key: 'ph',
    label: 'pH',
    unit: '',
    min: 6.5,
    max: 8.5,
    decimals: 1,
    description: 'Safe range 6.5 – 8.5. Outside 6.0 – 9.0 is critical.',
  },
  dissolved_oxygen: {
    key: 'dissolved_oxygen',
    label: 'Dissolved oxygen',
    unit: 'mg/L',
    min: DO_THRESHOLD_MG_L,
    decimals: 1,
    description: 'Healthy minimum 5.0 mg/L. Below 4.0 mg/L is critical.',
  },
  turbidity: {
    key: 'turbidity',
    label: 'Turbidity',
    unit: 'NTU',
    max: 25.0,
    decimals: 1,
    description: 'Flagged above 25.0 NTU. Above 50.0 NTU is critical.',
  },
  temperature: {
    key: 'temperature',
    label: 'Temperature',
    unit: '°C',
    min: 10.0,
    max: 32.0,
    decimals: 1,
    description: 'Normal 10 – 32 °C. Outside 5 – 35 °C is critical.',
  },
};

export const PARAMETER_SAFETY: Record<
  WaterParameter,
  { min?: number; max?: number; criticalMin?: number; criticalMax?: number }
> = {
  ph: { min: 6.5, max: 8.5, criticalMin: 6.0, criticalMax: 9.0 },
  dissolved_oxygen: { min: 5.0, criticalMin: 4.0 },
  turbidity: { max: 25.0, criticalMax: 50.0 },
  temperature: { min: 10.0, max: 32.0, criticalMin: 5.0, criticalMax: 35.0 },
};

export function getEffectiveNodeStatus(node: Node, nowMs = Date.now()): NodeStatus {
  const seenMs = new Date(node.last_seen).getTime();
  if (Number.isNaN(seenMs) || nowMs - seenMs > OFFLINE_THRESHOLD_MS) {
    return 'offline';
  }
  return node.status;
}

/**
 * Classify a reading into the same three bands the backend decision engine uses:
 * outside the critical band -> critical, outside the safe band -> warning.
 */
export function getParameterSeverity(parameter: WaterParameter, value: number): ParameterSeverity {
  const band = PARAMETER_SAFETY[parameter];
  if (band.criticalMin !== undefined && value < band.criticalMin) return 'critical';
  if (band.criticalMax !== undefined && value > band.criticalMax) return 'critical';
  if (band.min !== undefined && value < band.min) return 'warning';
  if (band.max !== undefined && value > band.max) return 'warning';
  return 'normal';
}

export function isParameterOutOfRange(parameter: WaterParameter, value: number): boolean {
  const { min, max } = PARAMETER_THRESHOLDS[parameter];
  return (min !== undefined && value < min) || (max !== undefined && value > max);
}

function formatTime(iso: string, withSeconds: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  });
}

export const formatTimeHMS = (iso: string) => formatTime(iso, true);
export const formatTimeHM = (iso: string) => formatTime(iso, false);

export function formatRelativeAlertTime(iso: string, nowMs = Date.now()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--';

  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ts = date.getTime();

  if (ts >= startOfToday) return formatTimeHM(iso);
  if (ts >= startOfToday - 24 * 60 * 60 * 1000) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatMetric(value: number | null | undefined, decimals: number): string {
  return value === null || value === undefined || Number.isNaN(value) ? '--' : value.toFixed(decimals);
}

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '--' : value.toLocaleString();
}
