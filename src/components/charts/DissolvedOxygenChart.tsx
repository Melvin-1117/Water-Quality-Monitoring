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
import { DO_THRESHOLD_MG_L, formatTimeHM } from '@/lib/constants';
import type { Node, Reading } from '@/types';

const SERIES_COLORS = ['#0B6670', '#B84214', '#4B5563', '#8A5A00'];

interface DissolvedOxygenChartProps {
  nodes: Node[];
  readingsByNode: Record<string, Reading[]>;
  isLoading?: boolean;
}

interface ChartRow {
  label: string;
  timestampMs: number;
  [nodeId: string]: number | string;
}

interface ThresholdDotProps {
  cx?: number;
  cy?: number;
  value?: number;
  stroke?: string;
}

function BelowThresholdDot({ cx, cy, value, stroke }: ThresholdDotProps) {
  if (cx === undefined || cy === undefined || value === undefined) {
    return null;
  }
  if (value >= DO_THRESHOLD_MG_L) {
    return null;
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill="#FFFFFF"
      stroke={stroke ?? '#B84214'}
      strokeWidth={2}
    />
  );
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey: string;
    name: string;
    value: number;
    color: string;
  }>;
  label?: string;
}

function ChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-[12px] shadow-sm">
      <p className="mb-1.5 font-semibold text-ink tabular-nums">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-secondary">
              <span
                className="inline-block h-2 w-2 rounded-sm"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums font-semibold text-ink">
              {Number(entry.value).toFixed(2)} mg/L
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DissolvedOxygenChart({
  nodes,
  readingsByNode,
  isLoading,
}: DissolvedOxygenChartProps) {
  const { chartData, yDomain, yTicks } = useMemo(() => {
    const bucketMap = new Map<number, ChartRow>();

    nodes.forEach((node) => {
      const series = readingsByNode[node.node_id] ?? [];
      series.forEach((reading) => {
        const ms = new Date(reading.timestamp).getTime();
        if (Number.isNaN(ms)) return;
        // Bucket nearby readings (within 5 minutes) so multi-node points align on the x-axis.
        const bucket = Math.round(ms / (5 * 60 * 1000)) * (5 * 60 * 1000);
        const existing = bucketMap.get(bucket) ?? {
          label: formatTimeHM(new Date(bucket).toISOString()),
          timestampMs: bucket,
        };
        existing[node.node_id] = reading.dissolved_oxygen;
        bucketMap.set(bucket, existing);
      });
    });

    const rows = Array.from(bucketMap.values()).sort((a, b) => a.timestampMs - b.timestampMs);

    let minVal = DO_THRESHOLD_MG_L - 1;
    let maxVal = 8;
    rows.forEach((row) => {
      nodes.forEach((node) => {
        const val = row[node.node_id];
        if (typeof val === 'number') {
          if (val < minVal) minVal = Math.floor(val);
          if (val > maxVal) maxVal = Math.ceil(val);
        }
      });
    });

    const domainMin = Math.min(4, minVal);
    const domainMax = Math.max(8, maxVal);
    const ticks: number[] = [];
    for (let t = domainMin; t <= domainMax; t += 2) {
      ticks.push(t);
    }

    return {
      chartData: rows,
      yDomain: [domainMin, domainMax] as [number, number],
      yTicks: ticks,
    };
  }, [nodes, readingsByNode]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-wrap gap-y-2 pb-3">
        <CardTitle>Dissolved oxygen, last 24 hours</CardTitle>

        <div className="flex flex-wrap items-center gap-4">
          {nodes.map((node, index) => (
            <div key={node.node_id} className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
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
          <div className="h-[220px] w-full animate-pulse rounded-lg bg-page" />
        ) : chartData.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center rounded-lg bg-page text-sm text-ink-secondary">
            No dissolved oxygen readings available for the last 24 hours.
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 12, right: 16, left: -18, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="#EEF0F3" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#596573', fontSize: 11.5 }}
                  dy={8}
                />
                <YAxis
                  domain={yDomain}
                  ticks={yTicks}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#596573', fontSize: 11.5 }}
                />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine
                  y={DO_THRESHOLD_MG_L}
                  stroke="#6B7280"
                  strokeDasharray="5 5"
                  label={{
                    value: `Threshold ${DO_THRESHOLD_MG_L.toFixed(1)} mg/L`,
                    position: 'insideBottomLeft',
                    fill: '#475467',
                    fontSize: 11.5,
                    offset: 6,
                  }}
                />
                {nodes.map((node, index) => {
                  const color = SERIES_COLORS[index % SERIES_COLORS.length];
                  return (
                    <Line
                      key={node.node_id}
                      type="linear"
                      dataKey={node.node_id}
                      name={node.name}
                      stroke={color}
                      strokeWidth={2}
                      connectNulls
                      isAnimationActive={false}
                      dot={<BelowThresholdDot stroke={color} />}
                      activeDot={{ r: 4, fill: color, stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
