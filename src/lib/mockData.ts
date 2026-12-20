import type { Alert, FLRound, FLStatus, Node, Reading } from '@/types';

const BASE_TIME = Date.now();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const isoAgo = (msAgo: number) => new Date(BASE_TIME - msAgo).toISOString();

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

export function getMockNodes(): Node[] {
  return [
    {
      node_id: 'node-01',
      name: 'River Node 01',
      location: 'Location A',
      status: 'normal',
      last_seen: isoAgo(18 * 1000),
    },
    {
      node_id: 'node-02',
      name: 'River Node 02',
      location: 'Location B',
      status: 'suspicious',
      last_seen: isoAgo(21 * 1000),
    },
    {
      node_id: 'node-03',
      name: 'River Node 03',
      location: 'Location C',
      status: 'offline',
      last_seen: isoAgo(84 * MINUTE),
    },
  ];
}

export function getMockReadings(nodeId: string, fromIso?: string, toIso?: string): Reading[] {
  const fromMs = fromIso ? new Date(fromIso).getTime() : -Infinity;
  const toMs = toIso ? new Date(toIso).getTime() : Infinity;

  let points: Reading[];
  const series = ONLINE_SERIES[nodeId];

  if (series) {
    points = series.do.map((dissolved_oxygen, index) => {
      const isLast = index === series.do.length - 1;
      const msAgo = isLast ? series.lastAgoMs : (series.do.length - 1 - index) * 3 * HOUR;
      return {
        node_id: nodeId,
        timestamp: isoAgo(msAgo),
        ph: series.ph[index],
        dissolved_oxygen,
        turbidity: series.turbidity[index],
        temperature: series.temperature[index],
      };
    });
  } else {
    points = [9 * HOUR, 6 * HOUR, 3 * HOUR, 84 * MINUTE].map((offset, idx) => ({
      node_id: nodeId,
      timestamp: isoAgo(offset),
      ph: 7.0 + idx * 0.05,
      dissolved_oxygen: 6.4 - idx * 0.05,
      turbidity: 14.0 + idx * 0.5,
      temperature: 27.6 + idx * 0.1,
    }));
  }

  return points.filter((r) => {
    const ms = new Date(r.timestamp).getTime();
    return ms >= fromMs && ms <= toMs;
  });
}

export function getMockLatestReadings(): Reading[] {
  return Object.entries(ONLINE_SERIES).map(([node_id, series]) => {
    const last = series.do.length - 1;
    return {
      node_id,
      timestamp: isoAgo(series.lastAgoMs),
      ph: series.ph[last],
      dissolved_oxygen: series.do[last],
      turbidity: series.turbidity[last],
      temperature: series.temperature[last],
    };
  });
}

export function getMockAlerts(): Alert[] {
  return [
    {
      id: 'alert-001',
      node_id: 'node-02',
      severity: 'high',
      message: 'Abnormal pattern detected. This location requires investigation.',
      created_at: isoAgo(13 * MINUTE),
      resolved: false,
    },
    {
      id: 'alert-002',
      node_id: 'node-03',
      severity: 'medium',
      message: 'No readings received for more than 60 minutes.',
      created_at: isoAgo(24 * MINUTE),
      resolved: false,
    },
    {
      id: 'alert-003',
      node_id: 'node-01',
      severity: 'low',
      message: 'Transient pH excursion returned to the normal range after 12 minutes.',
      created_at: isoAgo(26 * HOUR),
      resolved: true,
    },
  ];
}

export function getMockFLStatus(): FLStatus {
  return {
    round: 12,
    total_rounds: 20,
    clients_active: 2,
    clients_total: 3,
    aggregation: 'FedAvg',
    last_aggregation_at: isoAgo(3 * MINUTE),
    global_f1: null,
  };
}

export function getMockFLRounds(): FLRound[] {
  return Array.from({ length: 12 }, (_, idx) => {
    const round = idx + 1;
    return {
      round,
      clients_participating: round % 4 === 0 ? 2 : 3,
      clients_total: 3,
      aggregated_at: isoAgo((12 - round) * 10 * MINUTE + 3 * MINUTE),
      local_f1_avg: null,
      global_f1: null,
      global_loss: null,
    };
  });
}

export const MOCK_READINGS_TODAY_COUNT = 2880;
