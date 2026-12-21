import { Radio } from 'lucide-react';
import { formatTimeHMS } from '@/lib/constants';
import { buildDevicePayload } from '@/lib/sensorBoard';
import { cn } from '@/lib/utils';
import type { Node, Reading } from '@/types';

interface DevicePayloadTickerProps {
  reading?: Reading;
  node?: Node;
  isLoading?: boolean;
  sampleMode?: boolean;
}

/**
 * Raw device transmission strip: shows the newest reading in the same JSON
 * contract an ESP32 posts to `POST /api/readings`, so the path from sensor to
 * dashboard is visible in one place.
 */
export function DevicePayloadTicker({
  reading,
  node,
  isLoading,
  sampleMode = false,
}: DevicePayloadTickerProps) {
  if (isLoading && !reading) {
    return (
      <div className="mt-3 overflow-hidden rounded-xl border border-[#1E3445] bg-[#0D1A24]">
        <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-2.5">
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="h-3 w-32 animate-pulse rounded bg-white/10" />
        </div>
        <div className="space-y-2 px-3.5 py-3">
          <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
        </div>
      </div>
    );
  }

  if (!reading) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-page px-3.5 py-3 text-[12px] text-ink-secondary">
        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        No device transmission yet. Waiting for the first reading from a sensor node.
      </div>
    );
  }

  const payload = buildDevicePayload(reading);
  const json = JSON.stringify(payload);

  return (
    <section
      aria-label="Latest device transmission"
      className="mt-3 overflow-hidden rounded-xl border border-[#1E3445] bg-[#0D1A24] text-[#D7E3EA] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-white/10 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span
              className={cn(
                'absolute inline-flex h-full w-full rounded-full opacity-60',
                sampleMode ? 'bg-amber-300' : 'bg-emerald-400 motion-safe:animate-ping'
              )}
            />
            <span
              className={cn(
                'relative inline-flex h-2 w-2 rounded-full',
                sampleMode ? 'bg-amber-300' : 'bg-emerald-400'
              )}
            />
          </span>
          <span className="text-[12px] font-semibold text-white">Device transmission</span>
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10.5px] text-[#9FD8DD]">
            POST /api/readings
          </code>
          {sampleMode && (
            <span className="text-[10.5px] text-amber-200/80">sample payload</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#A9C0CE]">
          {node && <span className="font-medium text-[#C9DCE8]">{node.name}</span>}
          <span className="tabular-nums">{formatTimeHMS(reading.timestamp)}</span>
        </div>
      </div>
      <div className="px-3.5 py-2.5">
        <pre
          key={reading.timestamp}
          className="sensor-payload-in overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-[#CFE0EA]"
        >
          {json}
        </pre>
      </div>
    </section>
  );
}
