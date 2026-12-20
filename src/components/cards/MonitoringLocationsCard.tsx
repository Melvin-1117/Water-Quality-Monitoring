import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NodeStatusBadge } from '@/components/ui/StatusBadge';
import { getEffectiveNodeStatus } from '@/lib/constants';
import type { Node } from '@/types';

interface MonitoringLocationsCardProps {
  nodes: Node[];
  isLoading?: boolean;
}

export function MonitoringLocationsCard({ nodes, isLoading }: MonitoringLocationsCardProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle>Monitoring locations</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pt-1">
        {isLoading ? (
          <div className="space-y-4 py-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-page" />
            ))}
          </div>
        ) : nodes.length === 0 ? (
          <p className="py-6 text-sm text-ink-secondary">No monitoring nodes configured yet.</p>
        ) : (
          <ul className="divide-y divide-divider">
            {nodes.map((node) => {
              const status = getEffectiveNodeStatus(node);
              return (
                <li key={node.node_id}>
                  <Link
                    to={`/nodes/${encodeURIComponent(node.node_id)}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3.5 transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{node.name}</p>
                      <p className="truncate text-[12.5px] text-ink-secondary">{node.location}</p>
                    </div>
                    <NodeStatusBadge status={status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
