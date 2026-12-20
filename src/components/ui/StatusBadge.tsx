import { Badge } from '@/components/ui/badge';
import type { AlertSeverity, NodeStatus } from '@/types';

const NODE_STATUS_META: Record<NodeStatus, { label: string; variant: 'normal' | 'alert' | 'offline' }> = {
  normal: { label: 'Normal', variant: 'normal' },
  suspicious: { label: 'Suspicious', variant: 'alert' },
  offline: { label: 'Offline', variant: 'offline' },
};

export function NodeStatusBadge({ status }: { status: NodeStatus }) {
  const meta = NODE_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

const ALERT_SEVERITY_META: Record<
  AlertSeverity,
  { label: string; variant: 'alert' | 'warning' | 'offline' }
> = {
  high: { label: 'High', variant: 'alert' },
  medium: { label: 'Medium', variant: 'warning' },
  low: { label: 'Low', variant: 'offline' },
};

export function AlertStatusBadge({
  severity,
  resolved,
}: {
  severity: AlertSeverity;
  resolved: boolean;
}) {
  if (resolved) {
    return <Badge variant="normal">Resolved</Badge>;
  }
  const meta = ALERT_SEVERITY_META[severity];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
