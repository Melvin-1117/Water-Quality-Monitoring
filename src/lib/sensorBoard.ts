import type { ParameterSeverity } from '@/lib/constants';
import type { Node, Reading } from '@/types';

/** Visual state of a station board: the three reading bands plus offline. */
export type StationTone = ParameterSeverity | 'offline';

export interface DevicePayload {
  node_id: string;
  timestamp: string;
  ph: number;
  dissolved_oxygen: number;
  turbidity: number;
  temperature: number;
  ec?: number;
  source?: string;
}

/**
 * Shape a stored reading back into the JSON contract a device sends to
 * `POST /api/readings`. Optional fields are only included when present.
 */
export function buildDevicePayload(reading: Reading): DevicePayload {
  const payload: DevicePayload = {
    node_id: reading.node_id,
    timestamp: reading.timestamp,
    ph: reading.ph,
    dissolved_oxygen: reading.dissolved_oxygen,
    turbidity: reading.turbidity,
    temperature: reading.temperature,
  };
  if (typeof reading.ec === 'number' && Number.isFinite(reading.ec)) {
    payload.ec = reading.ec;
  }
  if (reading.source) {
    payload.source = reading.source;
  }
  return payload;
}

/** Most recently timestamped reading across the given nodes. */
export function findLatestReading(
  nodes: Node[],
  readingsByNodeId: Record<string, Reading | undefined>
): Reading | undefined {
  let latest: Reading | undefined;
  let latestMs = Number.NEGATIVE_INFINITY;

  nodes.forEach((node) => {
    const reading = readingsByNodeId[node.node_id];
    if (!reading) return;
    const ms = new Date(reading.timestamp).getTime();
    if (Number.isNaN(ms)) return;
    if (!latest || ms > latestMs) {
      latest = reading;
      latestMs = ms;
    }
  });

  return latest;
}

/**
 * Pick the board/LED colour for a station.
 * Offline wins over everything; an active alert (suspicious) or a critical
 * reading turns the board red; a warning-band reading turns it amber.
 */
export function getStationTone(options: {
  offline: boolean;
  suspicious: boolean;
  severities: ParameterSeverity[];
}): StationTone {
  if (options.offline) return 'offline';
  if (options.suspicious || options.severities.includes('critical')) return 'critical';
  if (options.severities.includes('warning')) return 'warning';
  return 'normal';
}
