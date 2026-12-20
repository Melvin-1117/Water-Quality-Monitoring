import type { Node, NodeStatus, ParameterThreshold, WaterParameter } from '@/types';

export const POLL_INTERVAL_MS = 10_000;
const OFFLINE_THRESHOLD_MS = 15 * 60 * 1000;
export const DO_THRESHOLD_MG_L = 5.0;

export const PARAMETER_THRESHOLDS: Record<WaterParameter, ParameterThreshold> = {
  ph: {
    key: 'ph',
    label: 'pH',
    unit: '',
    min: 6.5,
    max: 8.5,
    decimals: 1,
    description: 'Acceptable surface water range (6.5 to 8.5).',
  },
  dissolved_oxygen: {
    key: 'dissolved_oxygen',
    label: 'Dissolved oxygen',
    unit: 'mg/L',
    min: DO_THRESHOLD_MG_L,
    decimals: 1,
    description: 'Minimum healthy threshold is 5.0 mg/L.',
  },
  turbidity: {
    key: 'turbidity',
    label: 'Turbidity',
    unit: 'NTU',
    max: 25.0,
    decimals: 1,
    description: 'Flagged for investigation above 25.0 NTU.',
  },
  temperature: {
    key: 'temperature',
    label: 'Temperature',
    unit: '°C',
    max: 32.0,
    decimals: 1,
    description: 'Elevated temperature warning above 32.0 °C.',
  },
};

export function getEffectiveNodeStatus(node: Node, nowMs = Date.now()): NodeStatus {
  const seenMs = new Date(node.last_seen).getTime();
  if (Number.isNaN(seenMs) || nowMs - seenMs > OFFLINE_THRESHOLD_MS) {
    return 'offline';
  }
  return node.status;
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
