import { useMemo, useState } from 'react';
import { ParameterTrendChart } from '@/components/charts/ParameterTrendChart';
import { ParameterTabs } from '@/components/charts/ParameterTabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NodeStatusBadge } from '@/components/ui/StatusBadge';
import { useLatestReadings, useMultiNodeReadings, useNodes } from '@/hooks/useDashboardData';
import {
  PARAMETER_ORDER,
  PARAMETER_THRESHOLDS,
  TREND_WINDOW_MINUTES,
  formatMetric,
  getEffectiveNodeStatus,
  isParameterOutOfRange,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Reading, WaterParameter } from '@/types';

export function TrendsPage() {
  const [parameter, setParameter] = useState<WaterParameter>('dissolved_oxygen');
  const nodesQuery = useNodes();
  const latestQuery = useLatestReadings();

  const nodes = useMemo(() => nodesQuery.data ?? [], [nodesQuery.data]);
  const activeNodes = useMemo(
    () => nodes.filter((node) => getEffectiveNodeStatus(node) !== 'offline'),
    [nodes]
  );
  const nodeIds = useMemo(() => activeNodes.map((n) => n.node_id), [activeNodes]);
  const readingsQuery = useMultiNodeReadings(nodeIds, TREND_WINDOW_MINUTES);

  const latestByNode = useMemo(
    () =>
      (latestQuery.data ?? []).reduce<Record<string, Reading>>((acc, reading) => {
        acc[reading.node_id] = reading;
        return acc;
      }, {}),
    [latestQuery.data]
  );

  const outOfRange = useMemo(() => {
    const result: Partial<Record<WaterParameter, boolean>> = {};
    PARAMETER_ORDER.forEach((param) => {
      result[param] = activeNodes.some((node) => {
        const reading = latestByNode[node.node_id];
        const value = reading?.[param];
        return typeof value === 'number' && isParameterOutOfRange(param, value);
      });
    });
    return result;
  }, [activeNodes, latestByNode]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">Trends</h1>
        <p className="mt-1 text-[13.5px] text-ink-secondary">
          Compare all online nodes over the last {TREND_WINDOW_MINUTES} minutes. Offline nodes are excluded from
          the chart until they report again.
        </p>
      </header>

      <div className="space-y-3">
        <ParameterTabs value={parameter} onChange={setParameter} outOfRange={outOfRange} />
        <ParameterTrendChart
          nodes={activeNodes}
          readingsByNode={readingsQuery.data}
          parameter={parameter}
          title={`All nodes, last ${TREND_WINDOW_MINUTES} minutes`}
          isLoading={nodesQuery.isLoading || readingsQuery.isLoading}
          height={300}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Latest snapshot by node</CardTitle>
          <span className="text-[12.5px] text-ink-secondary">Live, polled every 3 s</span>
        </CardHeader>
        <CardContent className="overflow-x-auto pt-2">
          {nodesQuery.isLoading ? (
            <div className="h-24 animate-pulse rounded-md bg-page" />
          ) : (
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border text-[12px] text-ink-secondary">
                  <th className="py-2 pr-4 font-medium">Node</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  {PARAMETER_ORDER.map((param) => (
                    <th key={param} className="py-2 pr-4 font-medium">
                      {PARAMETER_THRESHOLDS[param].label}
                      {PARAMETER_THRESHOLDS[param].unit ? ` (${PARAMETER_THRESHOLDS[param].unit})` : ''}
                    </th>
                  ))}
                  <th className="py-2 font-medium">WQI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {nodes.map((node) => {
                  const status = getEffectiveNodeStatus(node);
                  const reading = status === 'offline' ? undefined : latestByNode[node.node_id];
                  return (
                    <tr key={node.node_id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-ink">{node.name}</p>
                        <p className="text-[12px] text-ink-secondary">{node.node_id}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <NodeStatusBadge status={status} />
                      </td>
                      {PARAMETER_ORDER.map((param) => {
                        const spec = PARAMETER_THRESHOLDS[param];
                        const value = reading?.[param];
                        const flagged =
                          typeof value === 'number' && isParameterOutOfRange(param, value);
                        return (
                          <td
                            key={param}
                            className={cn(
                              'py-3 pr-4 tabular-nums',
                              flagged ? 'font-semibold text-status-alert-fg' : 'text-ink'
                            )}
                          >
                            {typeof value === 'number' ? formatMetric(value, spec.decimals) : '--'}
                          </td>
                        );
                      })}
                      <td className="py-3 tabular-nums text-ink">
                        {reading?.wqi != null ? formatMetric(reading.wqi, 1) : '--'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
