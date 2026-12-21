import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSimStatus } from '@/hooks/useDashboardData';
import { simDemo, simEvent, simReset } from '@/lib/api';
import { cn } from '@/lib/utils';

type DemoAction = 'pollution' | 'offline' | 'recover' | 'demo' | 'reset';

const NODE_LABELS: Record<string, string> = {
  RIVER_NODE_01: 'Node 01',
  RIVER_NODE_02: 'Node 02',
  RIVER_NODE_03: 'Node 03',
};

const MODE_STYLES: Record<string, string> = {
  normal: 'bg-status-normal-bg text-status-normal-fg',
  pollution: 'bg-status-alert-bg text-status-alert-fg',
  recovering: 'bg-status-warning-bg text-status-warning-fg',
  offline: 'bg-status-offline-bg text-status-offline-fg',
};

export function DemoControlsCard() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const statusQuery = useSimStatus();

  const action = useMutation({
    mutationFn: (kind: DemoAction) => {
      switch (kind) {
        case 'pollution':
          return simEvent({
            type: 'pollution',
            node_id: 'RIVER_NODE_02',
            duration_seconds: 48,
          });
        case 'offline':
          return simEvent({
            type: 'offline',
            node_id: 'RIVER_NODE_03',
            duration_seconds: 30,
          });
        case 'recover':
          return simEvent({ type: 'recover' });
        case 'demo':
          return simDemo(true);
        case 'reset':
        default:
          return simReset(true);
      }
    },
    onMutate: () => {
      setError(null);
      setMessage(null);
    },
    onSuccess: (result) => {
      setMessage(result.message ?? 'Done.');
    },
    onError: (mutationError) => {
      setError(mutationError instanceof Error ? mutationError.message : 'Simulator action failed.');
    },
  });

  const status = statusQuery.data;
  const busy = action.isPending;

  const run = (kind: DemoAction) => action.mutate(kind);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <CardTitle>Demo controls</CardTitle>
        <Badge variant={status?.running ? 'normal' : 'offline'}>
          {status ? (status.running ? 'Simulator running' : 'Simulator stopped') : '--'}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="sm"
            className="col-span-2"
            disabled={busy}
            onClick={() => run('pollution')}
          >
            Trigger pollution · Node 02
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run('offline')}>
            Node 03 offline
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run('demo')}>
            Autopilot demo
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run('recover')}>
            Recover all
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => run('reset')}>
            Reset &amp; clear
          </Button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-ink-secondary">
            <span>
              {status?.running ? `Tick ${status.tick}` : 'Simulator not running'}
              {status?.autopilot ? ' · autopilot active' : ''}
            </span>
            <span className="tabular-nums">every {status ? status.interval_seconds : '--'} s</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(status?.nodes ?? {}).map(([nodeId, node]) => (
              <span
                key={nodeId}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium',
                  MODE_STYLES[node.mode] ?? 'bg-status-offline-bg text-status-offline-fg'
                )}
              >
                {NODE_LABELS[nodeId] ?? nodeId}
                <span className="opacity-80">{node.mode}</span>
              </span>
            ))}
            {!status && (
              <span className="text-[12px] text-ink-secondary">Connecting to simulator…</span>
            )}
          </div>
        </div>

        {(message || error) && (
          <p
            role="status"
            className={cn(
              'mt-auto rounded-lg px-3 py-2 text-[12px] leading-snug',
              error
                ? 'bg-status-alert-bg text-status-alert-fg'
                : 'bg-status-normal-bg text-status-normal-fg'
            )}
          >
            {error ?? message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
