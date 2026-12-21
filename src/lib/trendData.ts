import type { Reading, WaterParameter } from '@/types';

/** One x-axis row of the trend chart. Node ids map to numeric values or are absent. */
export interface TrendRow {
  ts: number;
  /** Node ids whose value on this row was interpolated between two own readings. */
  interpolated?: string[];
  [key: string]: number | null | string[] | undefined;
}

interface Point {
  ts: number;
  value: number;
}

const SECOND = 1_000;
const MIN_BRIDGE_MS = 8_000;
const MAX_BRIDGE_MS = 20_000;
const GAP_FACTOR = 3;

/**
 * Build a time-scaled dataset for the multi-node trend chart.
 *
 * - Readings are aligned to whole seconds so small clock offsets share a row.
 * - A node's neighbouring readings are bridged across rows that only exist
 *   because another node reported, so asynchronous ESP32 uploads still draw a
 *   continuous line ("≈" in tooltips).
 * - Real gaps (no reading for longer than 3× the node's median interval,
 *   clamped to 8–20 s) are left empty, so the line breaks instead of inventing
 *   data.
 */
export function buildTrendRows(
  nodeIds: string[],
  readingsByNode: Record<string, Reading[]>,
  parameter: WaterParameter
): TrendRow[] {
  const rowsMap = new Map<number, TrendRow>();
  const seriesByNode = new Map<string, Point[]>();

  nodeIds.forEach((nodeId) => {
    const series: Point[] = [];
    (readingsByNode[nodeId] ?? []).forEach((reading) => {
      const ms = new Date(reading.timestamp).getTime();
      const value = reading[parameter];
      if (Number.isNaN(ms) || typeof value !== 'number' || !Number.isFinite(value)) return;
      series.push({ ts: Math.floor(ms / SECOND) * SECOND, value });
    });
    series.sort((a, b) => a.ts - b.ts);
    seriesByNode.set(nodeId, series);

    series.forEach((point) => {
      const row = rowsMap.get(point.ts) ?? { ts: point.ts };
      row[nodeId] = point.value;
      rowsMap.set(point.ts, row);
    });
  });

  const timestamps = Array.from(rowsMap.keys()).sort((a, b) => a - b);

  seriesByNode.forEach((series, nodeId) => {
    if (series.length < 2) return;

    const gaps = series
      .slice(1)
      .map((point, index) => point.ts - series[index].ts)
      .filter((gap) => gap > 0)
      .sort((a, b) => a - b);
    const medianGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 2 * SECOND;
    const maxBridgeMs = Math.min(Math.max(medianGap * GAP_FACTOR, MIN_BRIDGE_MS), MAX_BRIDGE_MS);

    for (let index = 1; index < series.length; index += 1) {
      const previous = series[index - 1];
      const next = series[index];
      const span = next.ts - previous.ts;
      if (span <= 0 || span > maxBridgeMs) continue;

      for (const ts of timestamps) {
        if (ts <= previous.ts || ts >= next.ts) continue;
        const row = rowsMap.get(ts);
        if (!row || typeof row[nodeId] === 'number') continue;
        const ratio = (ts - previous.ts) / span;
        row[nodeId] = Number((previous.value + (next.value - previous.value) * ratio).toFixed(4));
        row.interpolated = [...(row.interpolated ?? []), nodeId];
      }
    }
  });

  return Array.from(rowsMap.values()).sort((a, b) => a.ts - b.ts);
}
