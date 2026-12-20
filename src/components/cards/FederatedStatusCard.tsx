import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { formatMetric, formatTimeHM } from '@/lib/constants';
import type { FLStatus } from '@/types';

interface FederatedStatusCardProps {
  status?: FLStatus;
  isLoading?: boolean;
}

export function FederatedStatusCard({ status, isLoading }: FederatedStatusCardProps) {
  const progressPct =
    status && status.total_rounds > 0
      ? Math.round((status.round / status.total_rounds) * 100)
      : 0;

  const isTraining = status ? status.round < status.total_rounds : false;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <CardTitle>Federated learning</CardTitle>
        <Badge variant={isTraining ? 'normal' : 'offline'}>
          {status ? (isTraining ? 'Training' : 'Complete') : '--'}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        {isLoading || !status ? (
          <div className="space-y-3 py-2">
            <div className="h-6 animate-pulse rounded-md bg-page" />
            <div className="h-24 animate-pulse rounded-md bg-page" />
          </div>
        ) : (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between text-[12.5px]">
                <span className="tabular-nums text-ink-secondary">
                  Round {status.round} of {status.total_rounds}
                </span>
                <span className="tabular-nums font-medium text-ink">{progressPct}%</span>
              </div>
              <Progress value={status.round} max={status.total_rounds} />
            </div>

            <dl className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary">Clients participating</dt>
                <dd className="tabular-nums font-semibold text-ink">
                  {status.clients_active} of {status.clients_total}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary">Aggregation</dt>
                <dd className="font-semibold text-ink">{status.aggregation || '--'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary">Last aggregation</dt>
                <dd className="tabular-nums font-semibold text-ink">
                  {formatTimeHM(status.last_aggregation_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary">Global model F1</dt>
                <dd className="tabular-nums font-semibold text-ink">
                  {status.global_f1 === null ? '--' : formatMetric(status.global_f1, 2)}
                </dd>
              </div>
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}
