import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  label: string;
  value: string;
  suffix?: string;
  valueClassName?: string;
}

export function KpiCard({ label, value, suffix, valueClassName }: KpiCardProps) {
  return (
    <Card className="px-5 py-4">
      <p className="text-[12.5px] font-medium text-ink-secondary">{label}</p>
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
