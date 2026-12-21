import { describe, expect, it } from 'vitest';
import type { Reading } from '@/types';
import { buildTrendRows } from './trendData';

const reading = (nodeId: string, iso: string, dissolved_oxygen: number): Reading => ({
  node_id: nodeId,
  timestamp: iso,
  ph: 7,
  dissolved_oxygen,
  turbidity: 12,
  temperature: 28,
});

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 20, 8, 0, seconds)).toISOString();

describe('buildTrendRows', () => {
  it('aligns readings with identical timestamps into shared rows without interpolation', () => {
    const rows = buildTrendRows(
      ['A', 'B'],
      {
        A: [reading('A', at(0), 6.0), reading('A', at(4), 6.4)],
        B: [reading('B', at(0), 5.0), reading('B', at(4), 5.2)],
      },
      'dissolved_oxygen'
    );

    expect(rows.map((row) => row.ts)).toEqual([
      Date.UTC(2026, 11, 20, 8, 0, 0),
      Date.UTC(2026, 11, 20, 8, 0, 4),
    ]);
    expect(rows[0].A).toBe(6.0);
    expect(rows[0].B).toBe(5.0);
    expect(rows[1].B).toBe(5.2);
    expect(rows.every((row) => row.interpolated === undefined)).toBe(true);
  });

  it('bridges asynchronous timestamps for a continuous line and marks them as interpolated', () => {
    const rows = buildTrendRows(
      ['A', 'B'],
      {
        A: [reading('A', at(0), 6.0), reading('A', at(4), 7.0)],
        B: [reading('B', at(2), 5.0), reading('B', at(6), 5.4)],
      },
      'dissolved_oxygen'
    );

    // A row exists at B's timestamp inside A's neighbouring readings.
    const rowAt2 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 2));
    expect(rowAt2?.B).toBe(5.0);
    expect(rowAt2?.A).toBe(6.5);
    expect(rowAt2?.interpolated).toEqual(['A']);

    // B has no reading before its first timestamp, so A's first row stays empty for B.
    const rowAt0 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 0));
    expect(rowAt0?.A).toBe(6.0);
    expect(rowAt0?.B).toBeUndefined();
    expect(rowAt0?.interpolated).toBeUndefined();
  });

  it('leaves a real gap empty instead of inventing values across it', () => {
    const rows = buildTrendRows(
      ['A', 'B'],
      {
        // 30 s gap for A — longer than the 20 s bridge cap.
        A: [reading('A', at(0), 6.0), reading('A', at(30), 7.0)],
        B: [reading('B', at(10), 5.0), reading('B', at(20), 5.2)],
      },
      'dissolved_oxygen'
    );

    const rowAt10 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 10));
    const rowAt20 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 20));
    expect(rowAt10?.A).toBeUndefined();
    expect(rowAt20?.A).toBeUndefined();
    expect(rows.some((row) => row.interpolated?.includes('A'))).toBe(false);
  });

  it('handles a normal reporting cadence with slightly offset clocks (5 s interval, 2 s offset)', () => {
    const rows = buildTrendRows(
      ['A', 'B'],
      {
        A: [reading('A', at(0), 6.0), reading('A', at(5), 6.1), reading('A', at(10), 6.2)],
        B: [reading('B', at(2), 5.0), reading('B', at(7), 5.1)],
      },
      'dissolved_oxygen'
    );

    // Median gap 5 s → bridge up to 15 s: B's readings are bridged across A's rows.
    const rowAt5 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 5));
    expect(rowAt5?.A).toBe(6.1);
    expect(rowAt5?.B).toBeCloseTo(5.0 + (0.1 * 3) / 5, 4);
    expect(rowAt5?.interpolated).toEqual(['B']);
    // B has no reading after 7 s, so rows at 10 s stay empty for B.
    const rowAt10 = rows.find((row) => row.ts === Date.UTC(2026, 11, 20, 8, 0, 10));
    expect(rowAt10?.B).toBeUndefined();
  });

  it('uses the selected parameter and ignores invalid readings', () => {
    const bad = { ...reading('A', 'not-a-date', 6.0) };
    const rows = buildTrendRows(
      ['A'],
      {
        A: [
          reading('A', at(1), 6.5),
          bad,
          { ...reading('A', at(2), 6.6), turbidity: 42.5 },
        ],
      },
      'turbidity'
    );

    expect(rows).toHaveLength(2);
    expect(rows[0].A).toBe(12);
    expect(rows[1].A).toBe(42.5);
  });
});
