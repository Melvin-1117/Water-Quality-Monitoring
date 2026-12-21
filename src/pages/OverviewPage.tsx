import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { KpiCard } from '@/components/cards/KpiCard';
import { MonitoringLocationsCard } from '@/components/cards/MonitoringLocationsCard';
import { NodeReadingCard } from '@/components/cards/NodeReadingCard';
import { RecentAlertsCard } from '@/components/cards/RecentAlertsCard';
import { DemoControlsCard } from '@/components/cards/DemoControlsCard';
import { LiveSensorBoard } from '@/components/sensors/LiveSensorBoard';
import { ParameterTrendChart } from '@/components/charts/ParameterTrendChart';
import { ParameterTabs } from '@/components/charts/ParameterTabs';
import { Badge } from '@/components/ui/badge';
import {
  useAlerts,
  useDashboardSummary,
  useLatestReadings,
  useMultiNodeReadings,
  useNodes,
} from '@/hooks/useDashboardData';
import { DEMO_CONTROLS_ENABLED, IS_MOCK_MODE } from '@/lib/api';
import {
  PARAMETER_ORDER,
  TREND_WINDOW_MINUTES,
  formatMetric,
  formatNumber,
  formatTimeHMS,
  getEffectiveNodeStatus,
  isParameterOutOfRange,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Alert, Node, Reading, WaterParameter } from '@/types';

const SHOW_DEMO_CONTROLS = DEMO_CONTROLS_ENABLED && !IS_MOCK_MODE;

function NewAlertBanner({ alerts, nodesById }: { alerts: Alert[]; nodesById: Record<string, Node> }) {
  if (alerts.length === 0) return null;
  return (
    <div className="space-y-2" aria-live="polite">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          className="flex flex-col gap-2 rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-status-alert-fg sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-1.5 inline-flex h-2 w-2 shrink-0 animate-ping rounded-full bg-status-alert-fg" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold">
                New alert · {nodesById[alert.node_id]?.name ?? alert.node_id}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug">{alert.message}</p>
            </div>
          </div>
          <Link
            to="/alerts"
            className="shrink-0 self-start rounded-lg border border-status-alert-border bg-surface px-3 py-1.5 text-[12.5px] font-medium text-status-alert-fg hover:bg-status-alert-bg sm:self-auto"
          >
            Review alerts
          </Link>
        </div>
      ))}
    </div>
  );
}

export function OverviewPage() {
  const nodesQuery = useNodes();
  const latestReadingsQuery = useLatestReadings();
  const alertsQuery = useAlerts({ status: 'all' });
  const summaryQuery = useDashboardSummary();

  const [parameter, setParameter] = useState<WaterParameter>('dissolved_oxygen');

  const nodes = useMemo(() => nodesQuery.data ?? [], [nodesQuery.data]);
  const latestReadings = latestReadingsQuery.data ?? [];
  const alerts = alertsQuery.data ?? [];
  const summary = summaryQuery.data;

  // Active (non-offline) nodes feed the rolling chart and the status dots on the tabs.
  const activeNodesForChart = useMemo(
    () => nodes.filter((node) => getEffectiveNodeStatus(node) !== 'offline'),
    [nodes]
  );

  const chartNodeIds = useMemo(
    () => activeNodesForChart.map((n) => n.node_id),
    [activeNodesForChart]
  );

  const readingsHistoryQuery = useMultiNodeReadings(chartNodeIds, TREND_WINDOW_MINUTES);

  const nodesById = useMemo(
    () =>
      nodes.reduce<Record<string, Node>>((acc, node) => {
        acc[node.node_id] = node;
        return acc;
      }, {}),
    [nodes]
  );

  const latestByNodeId = useMemo(
    () =>
      latestReadings.reduce<Record<string, Reading>>((acc, reading) => {
        acc[reading.node_id] = reading;
        return acc;
      }, {}),
    [latestReadings]
  );

  const outOfRangeByParameter = useMemo(() => {
    const result: Partial<Record<WaterParameter, boolean>> = {};
    PARAMETER_ORDER.forEach((param) => {
      result[param] = activeNodesForChart.some((node) => {
        const reading = latestByNodeId[node.node_id];
        if (!reading) return false;
        const value = reading[param];
        return typeof value === 'number' && isParameterOutOfRange(param, value);
      });
    });
    return result;
  }, [activeNodesForChart, latestByNodeId]);

  // Surface alerts that appear after the first load in a top banner.
  const seenAlertIds = useRef<Set<string> | null>(null);
  const [newAlertIds, setNewAlertIds] = useState<string[]>([]);

  useEffect(() => {
    if (!alertsQuery.data) return;
    const open = alertsQuery.data.filter((a) => !a.resolved);
    if (seenAlertIds.current === null) {
      seenAlertIds.current = new Set(open.map((a) => a.id));
      return;
    }
    const fresh = open.filter((a) => !seenAlertIds.current?.has(a.id));
    open.forEach((a) => seenAlertIds.current?.add(a.id));
    if (fresh.length > 0) {
      setNewAlertIds((prev) => [...fresh.map((a) => a.id), ...prev].slice(0, 3));
    }
  }, [alertsQuery.data]);

  useEffect(() => {
    if (newAlertIds.length === 0) return;
    const timer = window.setTimeout(() => setNewAlertIds([]), 15_000);
    return () => window.clearTimeout(timer);
  }, [newAlertIds]);

  const newAlerts = useMemo(
    () =>
      newAlertIds
        .map((id) => alerts.find((a) => a.id === id))
        .filter((a): a is Alert => Boolean(a)),
    [newAlertIds, alerts]
  );

  const onlineCount = summary?.nodes_online ?? activeNodesForChart.length;
  const suspiciousCount = summary?.nodes_suspicious ?? 0;
  const activeAlertCount = summary?.active_alerts ?? alerts.filter((a) => !a.resolved).length;

  const lastUpdatedIso = useMemo(() => {
    const timestamps = [
      nodesQuery.dataUpdatedAt,
      latestReadingsQuery.dataUpdatedAt,
      alertsQuery.dataUpdatedAt,
      summaryQuery.dataUpdatedAt,
    ].filter((ts) => ts > 0);
    if (timestamps.length === 0) return '';
    return new Date(Math.max(...timestamps)).toISOString();
  }, [
    nodesQuery.dataUpdatedAt,
    latestReadingsQuery.dataUpdatedAt,
    alertsQuery.dataUpdatedAt,
    summaryQuery.dataUpdatedAt,
  ]);

  const hasError =
    nodesQuery.isError || latestReadingsQuery.isError || alertsQuery.isError || summaryQuery.isError;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">Overview</h1>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            River water quality across all monitoring locations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums text-[12.5px] text-ink-secondary">
            Updated {lastUpdatedIso ? formatTimeHMS(lastUpdatedIso) : '--'}
          </span>
          {suspiciousCount > 0 ? (
            <Badge variant="alert" shape="pill" className="px-3 py-1 text-[12px]">
              {suspiciousCount === 1
                ? '1 location needs investigation'
                : `${suspiciousCount} locations need investigation`}
            </Badge>
          ) : nodes.length > 0 && onlineCount === nodes.length ? (
            <Badge variant="normal" shape="pill" className="px-3 py-1 text-[12px]">
              All locations normal
            </Badge>
          ) : null}
        </div>
      </header>

      {hasError && (
        <div
          role="alert"
          className="rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-[13px] text-status-alert-fg"
        >
          Unable to load live data from the FastAPI backend. Check `VITE_API_BASE_URL` or start the backend on port 8000.
        </div>
      )}

      <NewAlertBanner alerts={newAlerts} nodesById={nodesById} />

      {/* Row 1: KPI cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          label="Nodes online"
          value={nodesQuery.isLoading ? '--' : String(onlineCount)}
          suffix={nodesQuery.isLoading ? undefined : `of ${summary?.nodes_total ?? nodes.length}`}
        />
        <KpiCard
          label="Suspicious nodes"
          value={summaryQuery.isLoading ? '--' : String(suspiciousCount)}
          suffix={summaryQuery.isLoading ? undefined : 'under investigation'}
          valueClassName={suspiciousCount > 0 ? 'text-status-alert-fg' : undefined}
          highlighted={suspiciousCount > 0}
        />
        <KpiCard
          label="Active alerts"
          value={summaryQuery.isLoading ? '--' : String(activeAlertCount)}
          suffix={summaryQuery.isLoading ? undefined : 'open'}
          valueClassName={activeAlertCount > 0 ? 'text-status-alert-fg' : undefined}
          highlighted={activeAlertCount > 0}
        />
        <KpiCard
          label="Readings today"
          value={summaryQuery.isLoading ? '--' : formatNumber(summary?.readings_today)}
          suffix={summaryQuery.isLoading ? undefined : 'received'}
        />
        <KpiCard
          label="Average WQI"
          value={summaryQuery.isLoading ? '--' : formatMetric(summary?.avg_wqi ?? null, 1)}
          suffix={summary?.avg_wqi_category ?? undefined}
          valueClassName={
            summary?.avg_wqi_category && ['Fair', 'Poor', 'Very poor'].includes(summary.avg_wqi_category)
              ? 'text-status-alert-fg'
              : undefined
          }
        />
      </section>

      {/* Row 2: Live sensor board (ESP32 stations + raw payload strip) */}
      <LiveSensorBoard
        nodes={nodes}
        readingsByNodeId={latestByNodeId}
        isLoading={nodesQuery.isLoading || latestReadingsQuery.isLoading}
        sampleMode={IS_MOCK_MODE}
      />

      {/* Row 3: Parameter trend chart + Monitoring locations */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <ParameterTabs value={parameter} onChange={setParameter} outOfRange={outOfRangeByParameter} />
          <ParameterTrendChart
            nodes={activeNodesForChart}
            readingsByNode={readingsHistoryQuery.data}
            parameter={parameter}
            title={`Recent readings, last ${TREND_WINDOW_MINUTES} minutes`}
            isLoading={nodesQuery.isLoading || readingsHistoryQuery.isLoading}
            height={260}
          />
        </div>
        <div className="lg:col-span-4">
          <MonitoringLocationsCard nodes={nodes} isLoading={nodesQuery.isLoading} />
        </div>
      </section>

      {/* Row 3: Per-node reading cards */}
      <section aria-label="Latest readings by node" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {nodesQuery.isLoading ? (
          [0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[214px] animate-pulse rounded-card border border-border bg-surface"
            />
          ))
        ) : nodes.length === 0 ? (
          <p className="text-sm text-ink-secondary">No monitoring nodes configured yet.</p>
        ) : (
          nodes.map((node) => (
            <NodeReadingCard key={node.node_id} node={node} reading={latestByNodeId[node.node_id]} />
          ))
        )}
      </section>

      {/* Row 4: Recent alerts + demo controls */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={cn(SHOW_DEMO_CONTROLS ? 'lg:col-span-8' : 'lg:col-span-12')}>
          <RecentAlertsCard alerts={alerts} nodesById={nodesById} isLoading={alertsQuery.isLoading} />
        </div>
        {SHOW_DEMO_CONTROLS && (
          <div className="lg:col-span-4">
            <DemoControlsCard />
          </div>
        )}
      </section>
    </div>
  );
}
