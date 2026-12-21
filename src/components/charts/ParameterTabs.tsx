import { PARAMETER_ORDER, PARAMETER_THRESHOLDS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { WaterParameter } from '@/types';

interface ParameterTabsProps {
  value: WaterParameter;
  onChange: (parameter: WaterParameter) => void;
  outOfRange?: Partial<Record<WaterParameter, boolean>>;
  className?: string;
}

export function ParameterTabs({ value, onChange, outOfRange, className }: ParameterTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Water quality parameter"
      className={cn(
        'inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-surface p-1',
        className
      )}
    >
      {PARAMETER_ORDER.map((parameter) => {
        const spec = PARAMETER_THRESHOLDS[parameter];
        const active = parameter === value;
        const flagged = Boolean(outOfRange?.[parameter]);
        return (
          <button
            key={parameter}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(parameter)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
              active
                ? 'bg-brand text-white shadow-sm'
                : 'text-ink-secondary hover:bg-page hover:text-ink'
            )}
          >
            {spec.label}
            {flagged && (
              <span
                aria-label="outside safe range"
                title="Latest reading is outside the safe range"
                className={cn(
                  'inline-block h-2 w-2 rounded-full',
                  active ? 'bg-[#FFD8CC]' : 'bg-status-alert-fg'
                )}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
