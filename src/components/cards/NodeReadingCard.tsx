import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { NodeStatusBadge } from '@/components/ui/StatusBadge';
import {
  formatMetric,
  formatTimeHMS,
  getEffectiveNodeStatus,
  isParameterOutOfRange,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Node, Reading, WaterParameter } from '@/types';

interface NodeReadingCardProps {
  node: Node;
  reading?: Reading;
}

interface MetricCellProps {
  label: string;
  parameter: WaterParameter;
  value: number | null;
  unit: string;
  offline: boolean;
}

function MetricCell({ label, parameter, value, unit, offline }: MetricCellProps) {
  const showDash = offline || value === null || value === undefined;
  const outOfRange = !showDash && isParameterOutOfRange(parameter, value);
  const highlightAlert = outOfRange && (parameter === 'dissolved_oxygen' || parameter === 'turbidity');

  return (
    <div>
      <p className="text-[12px] font-medium text-ink-secondary">{label}</p>
      <div className="mt-1 flex items-baseline gap-1">
        <span
          className={cn(
            'tabular-nums text-[20px] font-semibold leading-none tracking-tight',
            showDash
              ? 'text-ink-muted'
              : highlightAlert
                ? 'text-status-alert-fg'
                : 'text-ink'
          )}
        >
          {showDash ? '--' : formatMetric(value, 1)}
        </span>
        {!showDash && unit && (
          <span className="text-[12px] font-normal text-ink-secondary">{unit}</span>
        )}
      </div>
    </div>
  );
}

export function NodeReadingCard({ node, reading }: NodeReadingCardProps) {
  const effectiveStatus = getEffectiveNodeStatus(node);
  const isOffline = effectiveStatus === 'offline';
  const isSuspicious = effectiveStatus === 'suspicious';

  return (
    <Link
      to={`/nodes/${encodeURIComponent(node.node_id)}`}
      className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-card"
    >
      <Card
        className={cn(
          'flex h-full flex-col transition-colors hover:border-ink/25',
          isSuspicious && 'border-status-alert-border hover:border-status-alert-fg/50'
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 pt-5">
          <h3 className="truncate text-[14.5px] font-semibold text-ink">{node.name}</h3>
          <NodeStatusBadge status={effectiveStatus} />
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-5 px-5 py-5">
          <MetricCell
            label="pH"
            parameter="ph"
            value={reading?.ph ?? null}
            unit=""
            offline={isOffline}
          />
          <MetricCell
            label="Dissolved oxygen"
            parameter="dissolved_oxygen"
            value={reading?.dissolved_oxygen ?? null}
            unit="mg/L"
            offline={isOffline}
          />
          <MetricCell
            label="Turbidity"
            parameter="turbidity"
            value={reading?.turbidity ?? null}
            unit="NTU"
            offline={isOffline}
          />
          <MetricCell
            label="Temperature"
            parameter="temperature"
            value={reading?.temperature ?? null}
            unit="°C"
            offline={isOffline}
          />
        </div>

        <div className="mt-auto border-t border-divider px-5 py-3">
          <p className="tabular-nums text-[12px] text-ink-secondary">
            {isOffline
              ? `No data since ${formatTimeHMS(node.last_seen)}`
              : `Last reading ${formatTimeHMS(reading?.timestamp ?? node.last_seen)}`}
          </p>
        </div>
      </Card>
    </Link>
  );
}
