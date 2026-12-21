import { useMemo } from 'react';
import { NodeReadingCard } from '@/components/cards/NodeReadingCard';
import { useLatestReadings, useNodes } from '@/hooks/useDashboardData';
import type { Reading } from '@/types';

export function NodesPage() {
  const nodesQuery = useNodes();
  const latestQuery = useLatestReadings();

  const nodes = useMemo(() => nodesQuery.data ?? [], [nodesQuery.data]);
  const latestByNode = useMemo(
    () =>
      (latestQuery.data ?? []).reduce<Record<string, Reading>>((acc, reading) => {
        acc[reading.node_id] = reading;
        return acc;
      }, {}),
    [latestQuery.data]
  );

  const isLoading = nodesQuery.isLoading || latestQuery.isLoading;
  const hasError = nodesQuery.isError || latestQuery.isError;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">Monitoring nodes</h1>
        <p className="mt-1 text-[13.5px] text-ink-secondary">
          Every ESP32 node, its latest transmitted reading, and communication status. Select a node for its full history.
        </p>
      </header>

      {hasError && (
        <div
          role="alert"
          className="rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-[13px] text-status-alert-fg"
        >
          Unable to load nodes from the backend.
        </div>
      )}

      <section aria-label="All nodes" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isLoading
          ? [0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[240px] animate-pulse rounded-card border border-border bg-surface"
              />
            ))
          : nodes.map((node) => (
              <NodeReadingCard key={node.node_id} node={node} reading={latestByNode[node.node_id]} />
            ))}
      </section>

      {!isLoading && nodes.length === 0 && !hasError && (
        <p className="text-sm text-ink-secondary">No nodes registered yet.</p>
      )}
    </div>
  );
}
