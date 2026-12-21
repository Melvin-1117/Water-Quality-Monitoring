import { describe, expect, it } from 'vitest';
import type { Node, Reading } from '@/types';
import { buildDevicePayload, findLatestReading, getStationTone } from './sensorBoard';

const reading = (nodeId: string, iso: string, ph = 7.0): Reading => ({
  node_id: nodeId,
  timestamp: iso,
  ph,
  dissolved_oxygen: 6.4,
  turbidity: 15.2,
  temperature: 27.9,
});

const node = (nodeId: string): Node => ({
  node_id: nodeId,
  name: nodeId,
  location: 'Location',
  status: 'normal',
  last_seen: '2026-12-20T08:00:00.000Z',
});

describe('buildDevicePayload', () => {
  it('keeps only the device contract fields and omits absent optional values', () => {
    const payload = buildDevicePayload({
      node_id: 'RIVER_NODE_02',
      timestamp: '2026-12-20T08:15:00.000Z',
      ph: 7.05,
      dissolved_oxygen: 6.5,
      turbidity: 16,
      temperature: 28.3,
      ec: null,
      wqi: 98.1,
      wqi_category: 'Excellent',
      source: null,
    });

    expect(payload).toEqual({
      node_id: 'RIVER_NODE_02',
      timestamp: '2026-12-20T08:15:00.000Z',
      ph: 7.05,
      dissolved_oxygen: 6.5,
      turbidity: 16,
      temperature: 28.3,
    });
    expect('wqi' in payload).toBe(false);
    expect('ec' in payload).toBe(false);
    expect('source' in payload).toBe(false);
  });

  it('includes EC and source when a device sends them', () => {
    const payload = buildDevicePayload({
      ...reading('RIVER_NODE_01', '2026-12-20T08:15:00.000Z'),
      ec: 420,
      source: 'esp32',
    });

    expect(payload.ec).toBe(420);
    expect(payload.source).toBe('esp32');
  });
});

describe('findLatestReading', () => {
  it('returns the newest valid reading across the configured nodes', () => {
    const latest = findLatestReading([node('A'), node('B'), node('C')], {
      A: reading('A', '2026-12-20T08:00:02.000Z'),
      B: reading('B', '2026-12-20T08:00:06.000Z'),
      C: reading('C', '2026-12-20T08:00:04.000Z'),
    });

    expect(latest?.node_id).toBe('B');
  });

  it('ignores unknown nodes, missing readings and invalid timestamps', () => {
    const latest = findLatestReading([node('A'), node('B')], {
      A: reading('A', 'not-a-date'),
      unknown: reading('unknown', '2026-12-20T08:00:30.000Z'),
      B: reading('B', '2026-12-20T08:00:04.000Z'),
    });

    expect(latest?.node_id).toBe('B');
    expect(findLatestReading([], {})).toBeUndefined();
  });
});

describe('getStationTone', () => {
  it('is offline regardless of the last reading when the node is offline', () => {
    expect(
      getStationTone({ offline: true, suspicious: true, severities: ['critical', 'critical'] })
    ).toBe('offline');
  });

  it('turns red for an active alert or any critical reading', () => {
    expect(getStationTone({ offline: false, suspicious: true, severities: ['normal'] })).toBe(
      'critical'
    );
    expect(
      getStationTone({ offline: false, suspicious: false, severities: ['normal', 'critical'] })
    ).toBe('critical');
  });

  it('turns amber for warning-band readings and green when everything is normal', () => {
    expect(
      getStationTone({ offline: false, suspicious: false, severities: ['normal', 'warning'] })
    ).toBe('warning');
    expect(
      getStationTone({ offline: false, suspicious: false, severities: ['normal', 'normal'] })
    ).toBe('normal');
    expect(getStationTone({ offline: false, suspicious: false, severities: [] })).toBe('normal');
  });
});
