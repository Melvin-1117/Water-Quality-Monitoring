import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AlertStatusBadge } from '@/components/ui/StatusBadge';
import { useAcknowledgeAlert, useAlerts, useNodes } from '@/hooks/useDashboardData';
import {
  formatMetric,
  formatRelativeAlertTime,
  formatTimeHMS,
  getParameterLabel,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { AlertSeverity } from '@/types';

type StatusFilter = 'open' | 'resolved' | 'all';
type SeverityFilter = AlertSeverity | 'all';

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

const SEVERITY_FILTERS: Array<{ value: SeverityFilter; label: string }> = [
  { value: 'all', label: 'All severities' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            option.value === value
              ? 'bg-brand text-white'
              : 'text-ink-secondary hover:bg-page hover:text-ink'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function AlertsPage() {
  const [status, setStatus] = useState<StatusFilter>('open');
  const [severity, setSeverity] = useState<SeverityFilter>('all');

  const alertsQuery = useAlerts({ status, severity });
  const nodesQuery = useNodes();
  const acknowledge = useAcknowledgeAlert();

  const nodesById = useMemo(
    () =>
      (nodesQuery.data ?? []).reduce<Record<string, string>>((acc, node) => {
        acc[node.node_id] = node.name;
        return acc;
      }, {}),
    [nodesQuery.data]
  );

  const alerts = useMemo(() => alertsQuery.data ?? [], [alertsQuery.data]);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">Alerts</h1>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Parameter threshold breaches and node connectivity events detected by the decision engine.
          </p>
        </div>
        <Badge variant="brand" shape="pill" className="self-start px-3 py-1 text-[12px] sm:self-auto">
          {alertsQuery.isLoading ? 'Loading…' : `${alerts.length} ${alerts.length === 1 ? 'alert' : 'alerts'}`}
        </Badge>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <FilterGroup label="Alert status" options={STATUS_FILTERS} value={status} onChange={setStatus} />
        <FilterGroup label="Alert severity" options={SEVERITY_FILTERS} value={severity} onChange={setSeverity} />
      </div>

      {alertsQuery.isError && (
        <div
          role="alert"
          className="rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-[13px] text-status-alert-fg"
        >
          Unable to load alerts from the backend.
        </div>
      )}

      {acknowledge.isError && (
        <div
          role="alert"
          className="rounded-card border border-status-alert-border bg-status-alert-bg px-4 py-3 text-[13px] text-status-alert-fg"
        >
          {acknowledge.error instanceof Error ? acknowledge.error.message : 'Could not acknowledge alert.'}
        </div>
      )}

      {alertsQuery.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[92px] animate-pulse rounded-card border border-border bg-surface" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-[14px] font-semibold text-ink">No alerts match these filters</p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            {status === 'open'
              ? 'All monitored parameters are within safe limits and every node is reporting.'
              : 'Try switching the status or severity filter.'}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => {
            const nodeName = nodesById[alert.node_id] ?? alert.node_id;
            const isPending = acknowledge.isPending && acknowledge.variables === alert.id;
            return (
              <li key={alert.id}>
                <Card
                  className={cn(
                    'p-4 transition-colors sm:px-5',
                    !alert.resolved && alert.severity === 'high' && 'border-status-alert-border'
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="shrink-0 pt-0.5">
                        <AlertStatusBadge severity={alert.severity} resolved={alert.resolved} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link
                            to={`/nodes/${encodeURIComponent(alert.node_id)}`}
                            className="text-[14px] font-semibold text-ink hover:text-brand hover:underline"
                          >
                            {nodeName}
                          </Link>
                          <span className="text-[12px] text-ink-secondary">
                            · {getParameterLabel(alert.parameter)}
                          </span>
                          {alert.value !== null && alert.value !== undefined && (
                            <span className="rounded-md bg-page px-2 py-0.5 text-[11.5px] tabular-nums text-ink-secondary">
                              reading {formatMetric(alert.value, 1)}
                              {alert.threshold_text ? ` · limit ${alert.threshold_text}` : ''}
                            </span>
                          )}
                          {!alert.resolved && alert.acknowledged && (
                            <Badge variant="warning" className="text-[11px]">
                              Acknowledged
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-[13px] leading-snug text-ink-secondary">{alert.message}</p>
                        <p className="mt-2 text-[12px] tabular-nums text-ink-muted">
                          Raised {formatRelativeAlertTime(alert.created_at)} ({formatTimeHMS(alert.created_at)})
                          {alert.resolved && alert.resolved_at
                            ? ` · resolved ${formatTimeHMS(alert.resolved_at)}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 pl-1 sm:pl-0">
                      {!alert.resolved && !alert.acknowledged ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => acknowledge.mutate(alert.id)}
                        >
                          {isPending ? 'Saving…' : 'Acknowledge'}
                        </Button>
                      ) : alert.resolved ? (
                        <span className="text-[12px] text-ink-muted">Closed</span>
                      ) : (
                        <span className="text-[12px] font-medium text-status-warning-fg">Acknowledged</span>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
