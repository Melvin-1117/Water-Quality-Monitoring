import { describe, expect, it } from 'vitest';
import {
  formatMetric,
  getEffectiveNodeStatus,
  getParameterLabel,
  getParameterSeverity,
  isParameterOutOfRange,
} from './constants';
import type { Node } from '@/types';

describe('isParameterOutOfRange', () => {
  it('flags values outside the safe bands', () => {
    expect(isParameterOutOfRange('ph', 6.5)).toBe(false);
    expect(isParameterOutOfRange('ph', 8.5)).toBe(false);
    expect(isParameterOutOfRange('ph', 6.4)).toBe(true);
    expect(isParameterOutOfRange('ph', 8.6)).toBe(true);

    expect(isParameterOutOfRange('dissolved_oxygen', 5.0)).toBe(false);
    expect(isParameterOutOfRange('dissolved_oxygen', 4.9)).toBe(true);

    expect(isParameterOutOfRange('turbidity', 25.0)).toBe(false);
    expect(isParameterOutOfRange('turbidity', 25.1)).toBe(true);

    expect(isParameterOutOfRange('temperature', 10)).toBe(false);
    expect(isParameterOutOfRange('temperature', 32)).toBe(false);
    expect(isParameterOutOfRange('temperature', 32.1)).toBe(true);
  });
});

describe('getParameterSeverity', () => {
  it('matches the backend warning and critical bands for every parameter', () => {
    expect(getParameterSeverity('ph', 6.5)).toBe('normal');
    expect(getParameterSeverity('ph', 8.5)).toBe('normal');
    expect(getParameterSeverity('ph', 6.4)).toBe('warning');
    expect(getParameterSeverity('ph', 6.0)).toBe('warning');
    expect(getParameterSeverity('ph', 5.9)).toBe('critical');
    expect(getParameterSeverity('ph', 8.6)).toBe('warning');
    expect(getParameterSeverity('ph', 9.0)).toBe('warning');
    expect(getParameterSeverity('ph', 9.1)).toBe('critical');

    expect(getParameterSeverity('dissolved_oxygen', 5.0)).toBe('normal');
    expect(getParameterSeverity('dissolved_oxygen', 4.9)).toBe('warning');
    expect(getParameterSeverity('dissolved_oxygen', 4.0)).toBe('warning');
    expect(getParameterSeverity('dissolved_oxygen', 3.9)).toBe('critical');

    expect(getParameterSeverity('turbidity', 25.0)).toBe('normal');
    expect(getParameterSeverity('turbidity', 25.1)).toBe('warning');
    expect(getParameterSeverity('turbidity', 50.0)).toBe('warning');
    expect(getParameterSeverity('turbidity', 50.1)).toBe('critical');

    expect(getParameterSeverity('temperature', 10)).toBe('normal');
    expect(getParameterSeverity('temperature', 32)).toBe('normal');
    expect(getParameterSeverity('temperature', 9.9)).toBe('warning');
    expect(getParameterSeverity('temperature', 5.0)).toBe('warning');
    expect(getParameterSeverity('temperature', 4.9)).toBe('critical');
    expect(getParameterSeverity('temperature', 32.1)).toBe('warning');
    expect(getParameterSeverity('temperature', 35.0)).toBe('warning');
    expect(getParameterSeverity('temperature', 35.1)).toBe('critical');
  });
});

describe('getEffectiveNodeStatus', () => {
  const now = Date.UTC(2026, 11, 20, 8, 0, 0);
  const node = (status: Node['status'], secondsAgo: number): Node => ({
    node_id: 'RIVER_NODE_01',
    name: 'River Node 01',
    location: 'Location A',
    status,
    last_seen: new Date(now - secondsAgo * 1_000).toISOString(),
  });

  it('keeps recent normal and suspicious statuses', () => {
    expect(getEffectiveNodeStatus(node('normal', 5), now)).toBe('normal');
    expect(getEffectiveNodeStatus(node('suspicious', 5), now)).toBe('suspicious');
  });

  it('marks a node offline once it has been silent for more than 15 minutes', () => {
    expect(getEffectiveNodeStatus(node('normal', 14 * 60), now)).toBe('normal');
    expect(getEffectiveNodeStatus(node('suspicious', 16 * 60), now)).toBe('offline');
    expect(getEffectiveNodeStatus(node('normal', 16 * 60), now)).toBe('offline');
  });
});

describe('formatters', () => {
  it('renders metrics with the requested decimals or a dash', () => {
    expect(formatMetric(7.246, 1)).toBe('7.2');
    expect(formatMetric(null, 1)).toBe('--');
    expect(formatMetric(undefined, 2)).toBe('--');
    expect(formatMetric(Number.NaN, 1)).toBe('--');
  });

  it('maps alert parameters to readable labels', () => {
    expect(getParameterLabel('dissolved_oxygen')).toBe('Dissolved oxygen');
    expect(getParameterLabel('connectivity')).toBe('Connectivity');
    expect(getParameterLabel(undefined)).toBe('General');
    expect(getParameterLabel('custom')).toBe('custom');
  });
});
