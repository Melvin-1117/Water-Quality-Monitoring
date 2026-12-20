import type { Alert, AlertSeverity, FLRound, FLStatus, Node, Reading } from '@/types';
import {
  getMockAlerts,
  getMockFLRounds,
  getMockFLStatus,
  getMockLatestReadings,
  getMockNodes,
  getMockReadings,
} from '@/lib/mockData';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
export const IS_MOCK_MODE = String(import.meta.env.VITE_USE_MOCK ?? 'true').toLowerCase() === 'true';

async function fetchJson<T>(path: string): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL is not configured.');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed (${response.status}) for ${path}`);
  }

  return (await response.json()) as T;
}

function buildQuery(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value !== 'all') query.set(key, value);
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export async function getNodes(): Promise<Node[]> {
  return IS_MOCK_MODE ? getMockNodes() : fetchJson<Node[]>('/api/nodes');
}

export async function getNodeReadings(
  nodeId: string,
  params?: { from?: string; to?: string }
): Promise<Reading[]> {
  if (IS_MOCK_MODE) {
    return getMockReadings(nodeId, params?.from, params?.to);
  }
  const qs = buildQuery({ from: params?.from, to: params?.to });
  return fetchJson<Reading[]>(`/api/nodes/${encodeURIComponent(nodeId)}/readings${qs}`);
}

export async function getLatestReadings(): Promise<Reading[]> {
  return IS_MOCK_MODE ? getMockLatestReadings() : fetchJson<Reading[]>('/api/readings/latest');
}

export async function getAlerts(params?: {
  status?: 'open' | 'resolved' | 'all';
  severity?: AlertSeverity | 'all';
}): Promise<Alert[]> {
  if (IS_MOCK_MODE) {
    return getMockAlerts().filter((alert) => {
      if (params?.status === 'open' && alert.resolved) return false;
      if (params?.status === 'resolved' && !alert.resolved) return false;
      if (params?.severity && params.severity !== 'all' && alert.severity !== params.severity) {
        return false;
      }
      return true;
    });
  }
  const qs = buildQuery({ status: params?.status, severity: params?.severity });
  return fetchJson<Alert[]>(`/api/alerts${qs}`);
}

export async function getFLStatus(): Promise<FLStatus> {
  return IS_MOCK_MODE ? getMockFLStatus() : fetchJson<FLStatus>('/api/fl/status');
}

export async function getFLRounds(): Promise<FLRound[]> {
  return IS_MOCK_MODE ? getMockFLRounds() : fetchJson<FLRound[]>('/api/fl/rounds');
}
