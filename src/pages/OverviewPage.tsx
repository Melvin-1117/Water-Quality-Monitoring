import { useMemo } from 'react';
import { KpiCard } from '@/components/cards/KpiCard';
import { MonitoringLocationsCard } from '@/components/cards/MonitoringLocationsCard';
import { NodeReadingCard } from '@/components/cards/NodeReadingCard';
import { RecentAlertsCard } from '@/components/cards/RecentAlertsCard';
import { FederatedStatusCard } from '@/components/cards/FederatedStatusCard';
import { DissolvedOxygenChart } from '@/components/charts/DissolvedOxygenChart';
import { Badge } from '@/components/ui/badge';
import {
  useAlerts,
  useFLStatus,
  useLatestReadings,
  useMultiNodeReadings,
  useNodes,
} from '@/hooks/useDashboardData';
import { IS_MOCK_MODE } from '@/lib/api';
import {
  formatNumber,
  formatTimeHMS,
  getEffectiveNodeStatus,
} from '@/lib/constants';
import { MOCK_READINGS_TODAY_COUNT } from '@/lib/mockData';
import type { Node, Reading } from '@/types';

export function OverviewPage() {
  const nodesQuery = useNodes();
  const latestReadingsQuery = useLatestReadings();
  const alertsQuery = useAlerts({ status: 'all' });
  const flStatusQuery = useFLStatus();

  const nodes = nodesQuery.data ?? [];
  const latestReadings = latestReadingsQuery.data ?? [];
  const alerts = alertsQuery.data ?? [];
  const flStatus = flStatusQuery.data;

  // Chart displays active (non-offline) nodes over the last 24 hours.
  const activeNodesForChart = useMemo(
    () => nodes.filter((node) => getEffectiveNodeStatus(node) !== 'offline'),
    [nodes]
  );

  const timeWindow = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const chartNodeIds = useMemo(
    () => activeNodesForChart.map((n) => n.node_id),
    [activeNodesForChart]
  );

  const readingsHistoryQuery = useMultiNodeReadings(
    chartNodeIds,
    timeWindow.from,
    timeWindow.to
  );

  const nodesById = useMemo(() => {
    return nodes.reduce<Record<string, Node>>((acc, node) => {
      acc[node.node_id] = node;
      return acc;
    }, {});
  }, [nodes]);

  const latestByNodeId = useMemo(() => {
    return latestReadings.reduce<Record<string, Reading>>((acc, reading) => {
      acc[reading.node_id] = reading;
      return acc;
    }, {});
  }, [latestReadings]);

  const onlineCount = useMemo(
    () => nodes.filter((n) => getEffectiveNodeStatus(n) !== 'offline').length,
    [nodes]
  );

  const suspiciousCount = useMemo(
    () => nodes.filter((n) => getEffectiveNodeStatus(n) === 'suspicious').length,
    [nodes]
  );

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => !a.resolved).length,
    [alerts]
  );

  const lastUpdatedIso = useMemo(() => {
    const timestamps = [
      nodesQuery.dataUpdatedAt,
      latestReadingsQuery.dataUpdatedAt,
      alertsQuery.dataUpdatedAt,
      flStatusQuery.dataUpdatedAt,
    ].filter((ts) => ts > 0);
    if (timestamps.length === 0) return '';
    return new Date(Math.max(...timestamps)).toISOString();
  }, [
    nodesQuery.dataUpdatedAt,
    latestReadingsQuery.dataUpdatedAt,
    alertsQuery.dataUpdatedAt,
    flStatusQuery.dataUpdatedAt,
  ]);

  const readingsTodayValue = IS_MOCK_MODE ? MOCK_READINGS_TODAY_COUNT : null;
  const hasError =
    nodesQuery.isError ||
    latestReadingsQuery.isError ||
    alertsQuery.isError ||
    flStatusQuery.isError;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">
            Overview
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            River water quality across all monitoring locations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums text-[12.5px] text-ink-secondary">
            Updated {lastUpdatedIso ? formatTimeHMS(lastUpdatedIso) : '--'}
          </span>
          {suspiciousCount > 0 ? (
            <Badge variant="warning" shape="pill" className="px-3 py-1 text-[12px]">
              {suspiciousCount === 1
                ? '1 location needs investigation'
                : `${suspiciousCount} locations need investigation`}
            </Badge>
          ) : nodes.length > 0 ? (
            <Badge variant="normal" shape="pill" className="px-3 py-1 text-[12px]">
              All online locations normal
            </Badge>
          ) : null}
        </div>
      </header>

      {hasError && (
        <div
          role="alert"
          className="rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-[13px] text-status-alert-fg"
        >
          Unable to load live data from the FastAPI backend. Check `VITE_API_BASE_URL` or enable `VITE_USE_MOCK=true`.
        </div>
      )}

      {/* Row 1: 4 KPI cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Nodes online"
          value={nodesQuery.isLoading ? '--' : String(onlineCount)}
          suffix={nodesQuery.isLoading ? undefined : `of ${nodes.length}`}
        />
        <KpiCard
          label="Active alerts"
          value={alertsQuery.isLoading ? '--' : String(openAlertsCount)}
          suffix={alertsQuery.isLoading ? undefined : 'open'}
          valueClassName={openAlertsCount > 0 ? 'text-status-alert-fg' : undefined}
        />
        <KpiCard
          label="Readings today"
          value={formatNumber(readingsTodayValue)}
          suffix={readingsTodayValue !== null ? 'received' : undefined}
        />
        <KpiCard
          label="Federated round"
          value={flStatus ? String(flStatus.round) : '--'}
          suffix={flStatus ? `of ${flStatus.total_rounds}` : undefined}
        />
      </section>

      {/* Row 2: DO Line Chart + Monitoring Locations */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DissolvedOxygenChart
            nodes={activeNodesForChart}
            readingsByNode={readingsHistoryQuery.data}
            isLoading={nodesQuery.isLoading || readingsHistoryQuery.isLoading}
          />
        </div>
        <div className="lg:col-span-4">
          <MonitoringLocationsCard nodes={nodes} isLoading={nodesQuery.isLoading} />
        </div>
      </section>

      {/* Row 3: Per-node reading cards */}
      <section
        aria-label="Latest readings by node"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {nodesQuery.isLoading ? (
          [0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[214px] animate-pulse rounded-card border border-border bg-surface"
            />
          ))
        ) : (
          nodes.map((node) => (
            <NodeReadingCard
              key={node.node_id}
              node={node}
              reading={latestByNodeId[node.node_id]}
            />
          ))
        )}
      </section>

      {/* Row 4: Recent alerts + Federated learning */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RecentAlertsCard
            alerts={alerts}
            nodesById={nodesById}
            isLoading={alertsQuery.isLoading}
          />
        </div>
        <div className="lg:col-span-4">
          <FederatedStatusCard status={flStatus} isLoading={flStatusQuery.isLoading} />
        </div>
      </section>
    </div>
  );
}
