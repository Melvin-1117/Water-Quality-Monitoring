import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertStatusBadge } from '@/components/ui/StatusBadge';
import { formatRelativeAlertTime } from '@/lib/constants';
import type { Alert, Node } from '@/types';

interface RecentAlertsCardProps {
  alerts: Alert[];
  nodesById: Record<string, Node>;
  isLoading?: boolean;
}

function getAlertHeadline(alert: Alert, nodeName: string): string {
  if (alert.resolved) {
    return `Alert resolved at ${nodeName}`;
  }
  if (alert.severity === 'high') {
    return `Abnormal pattern at ${nodeName}`;
  }
  if (alert.message.toLowerCase().includes('no readings')) {
    return `${nodeName} stopped reporting`;
  }
  return `Observation at ${nodeName}`;
}

export function RecentAlertsCard({ alerts, nodesById, isLoading }: RecentAlertsCardProps) {
  const recentAlerts = alerts.slice(0, 5);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle>Recent alerts</CardTitle>
        <Link
          to="/alerts"
          className="text-[13px] font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          View all
        </Link>
      </CardHeader>

      <CardContent className="flex-1 pt-1">
        {isLoading ? (
          <div className="space-y-4 py-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-md bg-page" />
            ))}
          </div>
        ) : recentAlerts.length === 0 ? (
          <p className="py-6 text-sm text-ink-secondary">No alerts recorded.</p>
        ) : (
          <ul className="divide-y divide-divider">
            {recentAlerts.map((alert) => {
              const nodeName = nodesById[alert.node_id]?.name ?? alert.node_id;
              return (
                <li key={alert.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="pt-0.5 shrink-0">
                      <AlertStatusBadge severity={alert.severity} resolved={alert.resolved} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-ink">
                        {getAlertHeadline(alert, nodeName)}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-ink-secondary">
                        {alert.message}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 tabular-nums text-[12.5px] text-ink-secondary">
                    {formatRelativeAlertTime(alert.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
