import type {
  Alert,
  AlertSeverity,
  ApiMessage,
  DashboardSummary,
  Node,
  Reading,
  SimStatus,
} from '@/types';
import {
  getMockAlerts,
  getMockDashboardSummary,
  getMockLatestReadings,
  getMockNodes,
  getMockReadings,
} from '@/lib/mockData';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');
export const IS_MOCK_MODE = String(import.meta.env.VITE_USE_MOCK ?? 'false').toLowerCase() === 'true';
export const DEMO_CONTROLS_ENABLED =
  String(import.meta.env.VITE_DEMO_CONTROLS ?? 'true').toLowerCase() !== 'false';

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      let detail = '';
      try {
        const data = (await response.json()) as { detail?: unknown };
        if (typeof data.detail === 'string') detail = data.detail;
      } catch {
        // ignore non-JSON error bodies
      }
      throw new Error(
        detail
          ? `Request failed (${response.status}) for ${path}: ${detail}`
          : `Request failed (${response.status}) for ${path}`
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(`Request timed out for ${path}`);
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== 'all') {
      query.set(key, String(value));
    }
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export async function getNodes(): Promise<Node[]> {
  return IS_MOCK_MODE ? getMockNodes() : fetchJson<Node[]>('/api/nodes');
}

export async function getNodeReadings(
  nodeId: string,
  params?: { minutes?: number; from?: string; to?: string; limit?: number }
): Promise<Reading[]> {
  if (IS_MOCK_MODE) {
    return getMockReadings(nodeId, params?.from, params?.to);
  }
  const qs = buildQuery({
    minutes: params?.minutes,
    from: params?.from,
    to: params?.to,
    limit: params?.limit,
  });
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
  const qs = buildQuery({ status: params?.status ?? 'all', severity: params?.severity ?? 'all' });
  return fetchJson<Alert[]>(`/api/alerts${qs}`);
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return IS_MOCK_MODE ? getMockDashboardSummary() : fetchJson<DashboardSummary>('/api/dashboard/summary');
}

export async function acknowledgeAlert(alertId: string): Promise<Alert> {
  if (IS_MOCK_MODE) {
    const existing = getMockAlerts().find((alert) => alert.id === alertId);
    if (!existing) throw new Error('Alert not found');
    return { ...existing, acknowledged: true };
  }
  return fetchJson<Alert>(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
    method: 'POST',
  });
}

// ---------------------------------------------------------------------------
// Simulator / demo control endpoints (live mode only)
// ---------------------------------------------------------------------------

function ensureLive(action: string): void {
  if (IS_MOCK_MODE) {
    throw new Error(`${action} is only available when connected to the FastAPI backend.`);
  }
}

export async function getSimStatus(): Promise<SimStatus> {
  ensureLive('Simulator status');
  return fetchJson<SimStatus>('/api/dev/sim/status');
}

export async function simEvent(payload: {
  type: 'pollution' | 'offline' | 'recover' | 'reset';
  node_id?: string;
  duration_seconds?: number;
}): Promise<ApiMessage> {
  ensureLive('Simulator controls');
  return fetchJson<ApiMessage>('/api/dev/sim/event', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function simDemo(clearData = true): Promise<ApiMessage> {
  ensureLive('Autopilot demo');
  return fetchJson<ApiMessage>('/api/dev/sim/demo', {
    method: 'POST',
    body: JSON.stringify({ clear_data: clearData }),
  });
}

export async function simReset(clearData = true): Promise<ApiMessage> {
  ensureLive('Simulator reset');
  return fetchJson<ApiMessage>('/api/dev/sim/reset', {
    method: 'POST',
    body: JSON.stringify({ clear_data: clearData }),
  });
}
