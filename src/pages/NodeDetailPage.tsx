import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ParameterTrendChart } from '@/components/charts/ParameterTrendChart';
import { ParameterTabs } from '@/components/charts/ParameterTabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertStatusBadge, NodeStatusBadge } from '@/components/ui/StatusBadge';
import { useAcknowledgeAlert, useAlerts, useLatestReadings, useNodeReadings, useNodes } from '@/hooks/useDashboardData';
import {
  PARAMETER_ORDER,
  PARAMETER_THRESHOLDS,
  TREND_WINDOW_MINUTES,
  formatMetric,
  formatRelativeAlertTime,
  formatTimeHMS,
  getEffectiveNodeStatus,
  getParameterLabel,
  isParameterOutOfRange,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Reading, WaterParameter } from '@/types';

function ReadingTile({
  parameter,
  value,
  isOffline,
}: {
  parameter: WaterParameter;
  value: number | null | undefined;
  isOffline: boolean;
}) {
  const spec = PARAMETER_THRESHOLDS[parameter];
  const missing = isOffline || value === null || value === undefined;
  const outOfRange = !missing && isParameterOutOfRange(parameter, value);

  return (
    <div
      className={cn(
        'rounded-xl border border-divider px-4 py-3',
        outOfRange && 'border-status-alert-border bg-status-alert-bg'
      )}
    >
      <p className="text-[12px] font-medium text-ink-secondary">{spec.label}</p>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span
          className={cn(
            'tabular-nums text-[24px] font-semibold leading-none tracking-tight',
            missing ? 'text-ink-muted' : outOfRange ? 'text-status-alert-fg' : 'text-ink'
          )}
        >
          {missing || value === null || value === undefined ? '--' : formatMetric(value, spec.decimals)}
        </span>
        {!missing && spec.unit && (
          <span className="text-[13px] text-ink-secondary">{spec.unit}</span>
        )}
      </div>
      <p className="mt-1.5 text-[11.5px] text-ink-muted">{spec.description}</p>
    </div>
  );
}

export function NodeDetailPage() {
  const { nodeId = '' } = useParams();
  const [parameter, setParameter] = useState<WaterParameter>('dissolved_oxygen');

  const nodesQuery = useNodes();
  const latestQuery = useLatestReadings();
  const readingsQuery = useNodeReadings(nodeId, TREND_WINDOW_MINUTES);
  const alertsQuery = useAlerts({ status: 'all' });
  const acknowledge = useAcknowledgeAlert();

  const node = useMemo(
    () => (nodesQuery.data ?? []).find((n) => n.node_id === nodeId),
    [nodesQuery.data, nodeId]
  );

  const latestReading = useMemo(
    () => (latestQuery.data ?? []).find((r) => r.node_id === nodeId),
    [latestQuery.data, nodeId]
  );

  const readingsByNode = useMemo<Record<string, Reading[]>>(
    () => ({ [nodeId]: readingsQuery.data ?? [] }),
    [nodeId, readingsQuery.data]
  );

  const nodeAlerts = useMemo(
    () => (alertsQuery.data ?? []).filter((alert) => alert.node_id === nodeId),
    [alertsQuery.data, nodeId]
  );

  const outOfRange = useMemo(() => {
    const result: Partial<Record<WaterParameter, boolean>> = {};
    if (!latestReading) return result;
    PARAMETER_ORDER.forEach((param) => {
      const value = latestReading[param];
      result[param] = typeof value === 'number' && isParameterOutOfRange(param, value);
    });
    return result;
  }, [latestReading]);

  if (nodesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-md bg-surface" />
        <div className="h-[280px] animate-pulse rounded-card border border-border bg-surface" />
      </div>
    );
  }

  if (!node) {
    return (
      <div className="space-y-4">
        <Link to="/nodes" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to nodes
        </Link>
        <Card className="p-6">
          <p className="text-[14px] font-semibold text-ink">Node not found</p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            No monitoring node exists with the id “{nodeId}”. It may have been removed or reset.
          </p>
        </Card>
      </div>
    );
  }

  const status = getEffectiveNodeStatus(node);
  const isOffline = status === 'offline';

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/nodes"
          className="inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to nodes
        </Link>
      </div>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">{node.name}</h1>
            <NodeStatusBadge status={status} />
          </div>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            {node.location} · Node id <span className="font-mono text-[12.5px]">{node.node_id}</span>
          </p>
        </div>
        <p className="tabular-nums text-[12.5px] text-ink-secondary">
          {isOffline
            ? `Offline since ${formatTimeHMS(node.last_seen)}`
            : `Last reading ${formatTimeHMS(latestReading?.timestamp ?? node.last_seen)}`}
        </p>
      </header>

      {isOffline && (
        <div className="rounded-card border border-status-offline bg-status-offline-bg px-4 py-3 text-[13px] text-status-offline-fg">
          This node has stopped reporting. Values below are intentionally hidden until it comes back online; a
          connectivity alert has been raised.
        </div>
      )}

      <section aria-label="Latest reading" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PARAMETER_ORDER.map((param) => (
          <ReadingTile
            key={param}
            parameter={param}
            value={latestReading?.[param]}
            isOffline={isOffline}
          />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <ParameterTabs value={parameter} onChange={setParameter} outOfRange={isOffline ? {} : outOfRange} />
          <ParameterTrendChart
            nodes={isOffline ? [] : [node]}
            readingsByNode={isOffline ? {} : readingsByNode}
            parameter={parameter}
            title={`${node.name}, last ${TREND_WINDOW_MINUTES} minutes`}
            isLoading={readingsQuery.isLoading}
            height={260}
          />
        </div>

        <div className="lg:col-span-4">
          <Card className="flex h-full flex-col">
            <CardHeader className="pb-3">
              <CardTitle>Node snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-1 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Water Quality Index</span>
                <span
                  className={cn(
                    'tabular-nums font-semibold',
                    latestReading?.wqi != null && latestReading.wqi < 50 ? 'text-status-alert-fg' : 'text-ink'
                  )}
                >
                  {isOffline || latestReading?.wqi == null
                    ? '--'
                    : `${formatMetric(latestReading.wqi, 1)} · ${latestReading.wqi_category ?? ''}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Upstream order</span>
                <span className="tabular-nums font-medium text-ink">{node.upstream_order ?? '--'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Data source</span>
                <span className="font-medium text-ink">{latestReading?.source ?? '--'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Open alerts</span>
                <span
                  className={cn(
                    'tabular-nums font-semibold',
                    nodeAlerts.some((a) => !a.resolved) ? 'text-status-alert-fg' : 'text-ink'
                  )}
                >
                  {nodeAlerts.filter((a) => !a.resolved).length}
                </span>
              </div>
              <p className="rounded-lg bg-page px-3 py-2 text-[12px] leading-snug text-ink-secondary">
                Alerts fire only after 3 consecutive abnormal readings and resolve automatically after 5 normal
                readings (or when the node reports again after an outage).
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Alerts for this node</CardTitle>
          <span className="text-[12.5px] text-ink-secondary">{nodeAlerts.length} total</span>
        </CardHeader>
        <CardContent className="pt-1">
          {alertsQuery.isLoading ? (
            <div className="h-16 animate-pulse rounded-md bg-page" />
          ) : nodeAlerts.length === 0 ? (
            <p className="py-3 text-[13px] text-ink-secondary">No alerts have been recorded for this node.</p>
          ) : (
            <ul className="divide-y divide-divider">
              {nodeAlerts.map((alert) => (
                <li key={alert.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="shrink-0 pt-0.5">
                      <AlertStatusBadge severity={alert.severity} resolved={alert.resolved} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        {getParameterLabel(alert.parameter)}
                        {alert.value !== null && alert.value !== undefined && (
                          <span className="ml-1.5 font-normal tabular-nums text-ink-secondary">
                            {formatMetric(alert.value, 1)}
                            {alert.threshold_text ? ` · limit ${alert.threshold_text}` : ''}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-ink-secondary">{alert.message}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 pl-1 sm:pl-0">
                    <time dateTime={alert.created_at} className="tabular-nums text-[12px] text-ink-secondary">
                      {formatRelativeAlertTime(alert.created_at)}
                    </time>
                    {!alert.resolved && !alert.acknowledged && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={acknowledge.isPending}
                        onClick={() => acknowledge.mutate(alert.id)}
                      >
                        Acknowledge
                      </Button>
                    )}
                    {!alert.resolved && alert.acknowledged && (
                      <span className="text-[11.5px] font-medium text-status-warning-fg">Acknowledged</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
