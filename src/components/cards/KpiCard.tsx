import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  label: string;
  value: string;
  suffix?: string;
  valueClassName?: string;
  highlighted?: boolean;
}

export function KpiCard({ label, value, suffix, valueClassName, highlighted }: KpiCardProps) {
  return (
    <Card
      className={cn(
        'px-5 py-4 transition-all duration-300',
        highlighted && 'border-status-alert-border bg-status-alert-bg/40 ring-2 ring-status-alert-border/50'
      )}
    >
      <p className="flex items-center gap-2 text-[12.5px] font-medium text-ink-secondary">
        {label}
        {highlighted && (
          <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-status-alert-fg" aria-hidden="true" />
        )}
      </p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span
          className={cn(
            'tabular-nums text-[22px] font-semibold leading-tight tracking-tight text-ink',
            valueClassName
          )}
        >
          {value}
        </span>
        {suffix && <span className="text-[13px] font-normal text-ink-secondary">{suffix}</span>}
      </div>
    </Card>
  );
}
