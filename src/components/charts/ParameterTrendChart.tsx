import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  PARAMETER_THRESHOLDS,
  SERIES_COLORS,
  formatMetric,
  formatTimeHMS,
  isParameterOutOfRange,
} from '@/lib/constants';
import type { TrendRow as ChartRow } from '@/lib/trendData';
import { buildTrendRows } from '@/lib/trendData';
import type { Node, Reading, WaterParameter } from '@/types';

interface ParameterTrendChartProps {
  nodes: Node[];
  readingsByNode: Record<string, Reading[]>;
  parameter: WaterParameter;
  title?: string;
  isLoading?: boolean;
  height?: number;
}

interface DotRenderProps {
  cx?: number;
  cy?: number;
  value?: number | string | Array<number | string>;
  index?: number;
  key?: string | number;
}

interface TooltipEntry {
  dataKey?: string | number;
  value?: number | string | Array<number | string>;
  payload?: ChartRow;
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: number | string;
  unit: string;
  decimals: number;
  namesByKey: Record<string, string>;
  parameter: WaterParameter;
}

function TrendTooltip({
  active,
  payload,
  label,
  unit,
  decimals,
  namesByKey,
  parameter,
}: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const labelMs = Number(label);
  const heading = Number.isFinite(labelMs) ? formatTimeHMS(new Date(labelMs).toISOString()) : '--';

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-[12px] shadow-sm">
      <p className="mb-1.5 font-semibold tabular-nums text-ink">{heading}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          if (typeof entry.value !== 'number') return null;
          const key = String(entry.dataKey ?? '');
          const outOfRange = isParameterOutOfRange(parameter, entry.value);
          const estimated = Boolean(entry.payload?.interpolated?.includes(key));
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="text-ink-secondary">{namesByKey[key] ?? key}</span>
              <span
                className={
                  outOfRange
                    ? 'font-semibold tabular-nums text-status-alert-fg'
                    : 'font-semibold tabular-nums text-ink'
                }
              >
                {estimated ? '≈ ' : ''}
                {formatMetric(entry.value, decimals)}
                {unit ? ` ${unit}` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ParameterTrendChart({
  nodes,
  readingsByNode,
  parameter,
  title,
  isLoading,
  height = 230,
}: ParameterTrendChartProps) {
  const spec = PARAMETER_THRESHOLDS[parameter];

  const { rows, xDomain, yDomain } = useMemo(() => {
    const sorted = buildTrendRows(
      nodes.map((node) => node.node_id),
      readingsByNode,
      parameter
    );
    const values: number[] = [];
    sorted.forEach((row) => {
      nodes.forEach((node) => {
        const value = row[node.node_id];
        if (typeof value === 'number' && Number.isFinite(value)) values.push(value);
      });
    });

    let minVal = values.length ? Math.min(...values) : 0;
    let maxVal = values.length ? Math.max(...values) : 10;
    if (spec.min !== undefined) {
      minVal = Math.min(minVal, spec.min);
      maxVal = Math.max(maxVal, spec.min);
    }
    if (spec.max !== undefined) {
      maxVal = Math.max(maxVal, spec.max);
      minVal = Math.min(minVal, spec.max);
    }
    if (parameter !== 'ph') minVal = Math.max(0, minVal);
    const pad = Math.max((maxVal - minVal) * 0.12, 0.4);

    const domainMin = Number(Math.max(parameter === 'ph' ? 0 : 0, minVal - pad).toFixed(2));
    const domainMax = Number((maxVal + pad).toFixed(2));

    let domainX: [number, number];
    if (sorted.length === 0) {
      const now = Date.now();
      domainX = [now - 60_000, now];
    } else if (sorted.length === 1) {
      domainX = [sorted[0].ts - 30_000, sorted[0].ts + 30_000];
    } else {
      domainX = [sorted[0].ts, sorted[sorted.length - 1].ts];
    }

    return { rows: sorted, xDomain: domainX, yDomain: [domainMin, domainMax] as [number, number] };
  }, [nodes, readingsByNode, parameter, spec]);

  const namesByKey = useMemo(() => {
    const map: Record<string, string> = {};
    nodes.forEach((node) => {
      map[node.node_id] = node.name;
    });
    return map;
  }, [nodes]);

  const renderDot = (props: DotRenderProps) => {
    const { cx, cy, value, key, index } = props;
    const dotKey = key ?? index ?? `${cx}-${cy}`;
    if (cx === undefined || cy === undefined || typeof value !== 'number') {
      return <g key={dotKey} />;
    }
    if (!isParameterOutOfRange(parameter, value)) return <g key={dotKey} />;
    return (
      <circle key={dotKey} cx={cx} cy={cy} r={4} fill="#FFFFFF" stroke="#B42318" strokeWidth={2} />
    );
  };

  const heading = title ?? `${spec.label}, recent readings`;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-col items-start gap-2 pb-3 sm:flex-row sm:items-center">
        <CardTitle>{heading}</CardTitle>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {nodes.map((node, index) => (
            <div
              key={node.node_id}
              className="flex items-center gap-1.5 text-[12px] text-ink-secondary"
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: SERIES_COLORS[index % SERIES_COLORS.length] }}
                aria-hidden="true"
              />
              <span>{node.name}</span>
            </div>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-2">
        {isLoading ? (
          <div className="w-full animate-pulse rounded-lg bg-page" style={{ height }} />
        ) : rows.length === 0 ? (
          <div
            className="flex items-center justify-center rounded-lg bg-page text-sm text-ink-secondary"
            style={{ height }}
          >
            No {spec.label.toLowerCase()} readings available yet. Waiting for the next transmission…
          </div>
        ) : (
          <>
            <div className="w-full" style={{ height }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#EEF0F3" />
                  <XAxis
                    dataKey="ts"
                    type="number"
                    scale="time"
                    domain={xDomain}
                    tickFormatter={(value: number) => formatTimeHMS(new Date(value).toISOString())}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#596573', fontSize: 11.5 }}
                    minTickGap={48}
                    dy={8}
                  />
                  <YAxis
                    domain={yDomain}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#596573', fontSize: 11.5 }}
                    width={52}
                    tickFormatter={(value: number) => formatMetric(value, spec.decimals)}
                  />
                  <Tooltip
                    content={
                      <TrendTooltip
                        unit={spec.unit}
                        decimals={spec.decimals}
                        namesByKey={namesByKey}
                        parameter={parameter}
                      />
                    }
                  />
                  {spec.min !== undefined && (
                    <ReferenceLine
                      y={spec.min}
                      stroke="#98A2B3"
                      strokeDasharray="5 5"
                      label={{
                        value: `limit ${formatMetric(spec.min, spec.decimals)}${spec.unit ? ` ${spec.unit}` : ''}`,
                        position: 'insideBottomLeft',
                        fill: '#667085',
                        fontSize: 11,
                      }}
                    />
                  )}
                  {spec.max !== undefined && (
                    <ReferenceLine
                      y={spec.max}
                      stroke="#98A2B3"
                      strokeDasharray="5 5"
                      label={{
                        value: `limit ${formatMetric(spec.max, spec.decimals)}${spec.unit ? ` ${spec.unit}` : ''}`,
                        position: 'insideTopLeft',
                        fill: '#667085',
                        fontSize: 11,
                      }}
                    />
                  )}
                  {nodes.map((node, index) => {
                    const color = SERIES_COLORS[index % SERIES_COLORS.length];
                    return (
                      <Line
                        key={node.node_id}
                        type="monotone"
                        dataKey={node.node_id}
                        name={node.name}
                        stroke={color}
                        strokeWidth={2}
                        connectNulls={false}
                        isAnimationActive={false}
                        dot={renderDot}
                        activeDot={{ r: 4, fill: color, stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[11.5px] text-ink-muted">
              Dashed lines mark safe limits. Red-ringed points are outside the safe range; ≈ in tooltips marks
              values interpolated between a node's neighbouring readings. Gaps mean readings are missing.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
