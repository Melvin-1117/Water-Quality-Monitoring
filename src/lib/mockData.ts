import type { Alert, DashboardSummary, Node, Reading } from '@/types';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const isoAgo = (msAgo: number, nowMs = Date.now()) => new Date(nowMs - msAgo).toISOString();

const ONLINE_SERIES: Record<
  string,
  { do: number[]; ph: number[]; turbidity: number[]; temperature: number[]; lastAgoMs: number }
> = {
  'node-01': {
    do: [7.0, 6.9, 7.1, 6.8, 6.9, 7.0, 6.8, 6.9],
    ph: [7.2, 7.1, 7.3, 7.2, 7.2, 7.1, 7.2, 7.2],
    turbidity: [11.8, 12.1, 13.0, 12.4, 12.2, 12.7, 12.6, 12.5],
    temperature: [27.9, 28.0, 28.3, 28.6, 28.7, 28.5, 28.4, 28.4],
    lastAgoMs: 18 * 1000,
  },
  'node-02': {
    do: [6.8, 6.7, 6.9, 6.5, 5.5, 4.85, 5.2, 4.6],
    ph: [7.0, 6.9, 6.8, 6.6, 6.3, 6.0, 6.1, 6.1],
    turbidity: [14.2, 15.6, 18.4, 24.0, 36.2, 52.4, 49.1, 48.0],
    temperature: [28.2, 28.4, 28.7, 29.0, 29.3, 29.4, 29.2, 29.1],
    lastAgoMs: 21 * 1000,
  },
};

export function getMockNodes(nowMs = Date.now()): Node[] {
  return [
    {
      node_id: 'node-01',
      name: 'River Node 01',
      location: 'Location A',
      status: 'normal',
      last_seen: isoAgo(18 * 1000, nowMs),
      upstream_order: 1,
    },
    {
      node_id: 'node-02',
      name: 'River Node 02',
      location: 'Location B',
      status: 'suspicious',
      last_seen: isoAgo(21 * 1000, nowMs),
      upstream_order: 2,
    },
    {
      node_id: 'node-03',
      name: 'River Node 03',
      location: 'Location C',
      status: 'offline',
      last_seen: isoAgo(84 * MINUTE, nowMs),
      upstream_order: 3,
    },
  ];
}

export function getMockReadings(nodeId: string, fromIso?: string, toIso?: string): Reading[] {
  const nowMs = Date.now();
  const fromMs = fromIso ? new Date(fromIso).getTime() : -Infinity;
  const toMs = toIso ? new Date(toIso).getTime() : Infinity;

  let points: Reading[];
  const series = ONLINE_SERIES[nodeId];

  if (series) {
    points = series.do.map((dissolved_oxygen, index) => {
      const isLast = index === series.do.length - 1;
      const msAgo = isLast
        ? series.lastAgoMs
        : (series.do.length - 1 - index) * 2 * MINUTE;
      return {
        node_id: nodeId,
        timestamp: isoAgo(msAgo, nowMs),
        ph: series.ph[index],
        dissolved_oxygen,
        turbidity: series.turbidity[index],
        temperature: series.temperature[index],
      };
    });
  } else {
    points = [9 * HOUR, 6 * HOUR, 3 * HOUR, 84 * MINUTE].map((offset, idx) => ({
      node_id: nodeId,
      timestamp: isoAgo(offset, nowMs),
      ph: 7.0 + idx * 0.05,
      dissolved_oxygen: 6.4 - idx * 0.05,
      turbidity: 14.0 + idx * 0.5,
      temperature: 27.6 + idx * 0.1,
    }));
  }

  const withWqi = points.map((point) => {
    const wqi = Math.round(approximateWqi(point) * 10) / 10;
    return { ...point, wqi, wqi_category: wqiCategoryFor(wqi) };
  });

  return withWqi.filter((r) => {
    const ms = new Date(r.timestamp).getTime();
    return ms >= fromMs && ms <= toMs;
  });
}

export function getMockLatestReadings(): Reading[] {
  return Object.keys(ONLINE_SERIES)
    .map((nodeId) => {
      const points = getMockReadings(nodeId);
      return points[points.length - 1];
    })
    .filter((reading): reading is Reading => Boolean(reading));
}

export function getMockAlerts(): Alert[] {
  const nowMs = Date.now();
  return [
    {
      id: 'alert-001',
      node_id: 'node-02',
      severity: 'high',
      parameter: 'turbidity',
      value: 48.0,
      threshold_text: '≤ 25.0 NTU',
      message:
        'Critical: Turbidity 48.0 NTU is above the safe limit (25.0 NTU) at River Node 02. Immediate field inspection recommended.',
      created_at: isoAgo(4 * MINUTE, nowMs),
      resolved: false,
      acknowledged: false,
      resolved_at: null,
    },
    {
      id: 'alert-002',
      node_id: 'node-03',
      severity: 'medium',
      parameter: 'connectivity',
      value: null,
      threshold_text: '900 s',
      message:
        'No readings received from River Node 03 for more than 60 minutes. Check node power and network connectivity.',
      created_at: isoAgo(24 * MINUTE, nowMs),
      resolved: false,
      acknowledged: true,
      resolved_at: null,
    },
    {
      id: 'alert-003',
      node_id: 'node-01',
      severity: 'low',
      parameter: 'ph',
      value: 6.3,
      threshold_text: '6.5–8.5',
      message: 'Warning: pH 6.3 is below the safe range (6.5–8.5) at River Node 01. Monitor the node closely.',
      created_at: isoAgo(26 * HOUR, nowMs),
      resolved: true,
      acknowledged: true,
      resolved_at: isoAgo(25 * HOUR, nowMs),
    },
  ];
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function approximateWqi(reading: Reading): number {
  const phScore =
    reading.ph >= 6.5 && reading.ph <= 8.5
      ? 100
      : clamp(100 - (reading.ph < 6.5 ? 6.5 - reading.ph : reading.ph - 8.5) * 40);
  const doScore = clamp((reading.dissolved_oxygen / 6) * 100);
  const turbScore =
    reading.turbidity <= 10 ? 100 : clamp(100 - (reading.turbidity - 10) * (100 / 90));
  const tempScore =
    reading.temperature >= 15 && reading.temperature <= 30
      ? 100
      : clamp(100 - (reading.temperature > 30 ? reading.temperature - 30 : 15 - reading.temperature) * 8);
  return phScore * 0.25 + doScore * 0.35 + turbScore * 0.25 + tempScore * 0.15;
}

function wqiCategoryFor(wqi: number): string {
  return wqi >= 90 ? 'Excellent' : wqi >= 70 ? 'Good' : 'Fair';
}

export function getMockDashboardSummary(): DashboardSummary {
  const nodes = getMockNodes();
  const latest = getMockLatestReadings();
  const alerts = getMockAlerts();
  const onlineNodes = nodes.filter((n) => n.status !== 'offline');
  const latestByNode = new Map(latest.map((r) => [r.node_id, r]));
  const wqiValues = onlineNodes
    .map((n) => latestByNode.get(n.node_id))
    .filter((r): r is Reading => Boolean(r))
    .map(approximateWqi);
  const avgWqi = wqiValues.length
    ? Math.round((wqiValues.reduce((a, b) => a + b, 0) / wqiValues.length) * 10) / 10
    : null;

  return {
    nodes_total: nodes.length,
    nodes_online: onlineNodes.length,
    nodes_suspicious: nodes.filter((n) => n.status === 'suspicious').length,
    nodes_offline: nodes.filter((n) => n.status === 'offline').length,
    active_alerts: alerts.filter((a) => !a.resolved).length,
    readings_today: nodes.reduce((sum, n) => sum + getMockReadings(n.node_id).length, 0),
    avg_wqi: avgWqi,
    avg_wqi_category: avgWqi === null ? null : wqiCategoryFor(avgWqi),
    updated_at: new Date().toISOString(),
  };
}
