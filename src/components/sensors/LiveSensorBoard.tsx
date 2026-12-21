import { useMemo } from 'react';
import {
  ArrowRight,
  Cpu,
  Droplets,
  FlaskConical,
  Thermometer,
  Waves,
  Wifi,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { DevicePayloadTicker } from '@/components/sensors/DevicePayloadTicker';
import { Esp32Board } from '@/components/sensors/Esp32Board';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NodeStatusBadge } from '@/components/ui/StatusBadge';
import {
  PARAMETER_ORDER,
  PARAMETER_THRESHOLDS,
  formatMetric,
  formatTimeHMS,
  getEffectiveNodeStatus,
  getParameterSeverity,
  type ParameterSeverity,
} from '@/lib/constants';
import { findLatestReading, getStationTone, type StationTone } from '@/lib/sensorBoard';
import { cn } from '@/lib/utils';
import type { Node, Reading, WaterParameter } from '@/types';

interface LiveSensorBoardProps {
  nodes: Node[];
  readingsByNodeId: Record<string, Reading | undefined>;
  isLoading?: boolean;
  sampleMode?: boolean;
}

type ChipTone = ParameterSeverity | 'offline';

const CHIP_ICONS: Record<WaterParameter, LucideIcon> = {
  ph: FlaskConical,
  dissolved_oxygen: Droplets,
  turbidity: Waves,
  temperature: Thermometer,
};

const LEGEND: Array<{ label: string; dot: string }> = [
  { label: 'Normal', dot: 'bg-status-normal-fg' },
  { label: 'Warning', dot: 'bg-status-warning-fg' },
  { label: 'Critical', dot: 'bg-status-alert-fg' },
  { label: 'Offline', dot: 'bg-status-offline-fg' },
];

const CARD_STYLES: Record<StationTone, string> = {
  normal: 'border-border',
  warning: 'border-status-warning-fg/35',
  critical:
    'border-status-alert-border ring-2 ring-status-alert-border/35 shadow-[0_10px_28px_-18px_rgba(169,58,18,0.55)]',
  offline: 'border-border bg-[#FAFBFC]',
};

const STAGE_STYLES: Record<StationTone, string> = {
  normal: 'border-[#CFE7E9] bg-gradient-to-br from-[#F1FAFA] to-[#E2F3F4]',
  warning: 'border-[#EFD2A2] bg-gradient-to-br from-[#FFF9EE] to-[#FBEDD6]',
  critical: 'border-status-alert-border bg-gradient-to-br from-[#FFF4EF] to-[#FAE2D8]',
  offline: 'border-border bg-gradient-to-br from-[#F7F8FA] to-[#ECEFF2]',
};

const TONE_TEXT: Record<StationTone, string> = {
  normal: 'text-status-normal-fg',
  warning: 'text-status-warning-fg',
  critical: 'text-status-alert-fg',
  offline: 'text-status-offline-fg',
};

const TONE_LABEL: Record<StationTone, string> = {
  normal: 'Streaming',
  warning: 'Warning',
  critical: 'Alert',
  offline: 'No link',
};

const CHIP_STYLES: Record<ChipTone, string> = {
  normal: 'border-divider bg-surface',
  warning: 'border-status-warning-fg/30 bg-status-warning-bg/70',
  critical: 'border-status-alert-border bg-status-alert-bg',
  offline: 'border-divider bg-page/70',
};

const CHIP_LABEL_STYLES: Record<ChipTone, string> = {
  normal: 'text-ink-secondary',
  warning: 'text-status-warning-fg',
  critical: 'text-status-alert-fg',
  offline: 'text-ink-muted',
};

const CHIP_VALUE_STYLES: Record<ChipTone, string> = {
  normal: 'text-ink',
  warning: 'text-status-warning-fg',
  critical: 'text-status-alert-fg',
  offline: 'text-ink-muted',
};

const WATER_STYLES: Record<
  StationTone,
  {
    frame: string;
    back: string;
    front: string;
    tip: string;
    ripple: string;
    pill: string;
    dot: string;
  }
> = {
  normal: {
    frame: 'border-[#C6E3E6] bg-[#DDF2F3]',
    back: 'fill-[#B4E1E4]',
    front: 'fill-[#7FC6CE]',
    tip: '#0B6670',
    ripple: '#0B6670',
    pill: 'text-brand',
    dot: 'bg-status-normal-fg',
  },
  warning: {
    frame: 'border-[#EACB98] bg-[#F8E7C9]',
    back: 'fill-[#EACB98]',
    front: 'fill-[#D4A85E]',
    tip: '#8A5A00',
    ripple: '#8A5A00',
    pill: 'text-status-warning-fg',
    dot: 'bg-status-warning-fg',
  },
  critical: {
    frame: 'border-status-alert-border bg-[#F2D2C4]',
    back: 'fill-[#DFAE99]',
    front: 'fill-[#C0785D]',
    tip: '#A93A12',
    ripple: '#A93A12',
    pill: 'text-status-alert-fg',
    dot: 'bg-status-alert-fg',
  },
  offline: {
    frame: 'border-border bg-[#E9ECF0]',
    back: 'fill-[#D4D9DF]',
    front: 'fill-[#BCC4CC]',
    tip: '#64748B',
    ripple: '#64748B',
    pill: 'text-ink-secondary',
    dot: 'bg-status-offline-fg',
  },
};

/** Seamless wave tile: 3 periods of 120 user units (the CSS animation shifts one period). */
function buildWavePath(baseY: number, amplitude: number): string {
  let d = `M 0 ${baseY}`;
  for (let x = 0; x < 480; x += 120) {
    d += ` q 30 ${-amplitude} 60 0 t 60 0`;
  }
  return `${d} V 60 H 0 Z`;
}

const BACK_WAVE = buildWavePath(25, 5);
const FRONT_WAVE = buildWavePath(32, 4);

function RiverProbe({ tone }: { tone: StationTone }) {
  const water = WATER_STYLES[tone];
  const offline = tone === 'offline';
  const label = offline
    ? 'Sensor probe offline, water channel not being sampled'
    : tone === 'critical'
      ? 'Sensor probe in the river, water quality alert'
      : tone === 'warning'
        ? 'Sensor probe in the river, outside the safe range'
        : 'Sensor probe in clean river water';

  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'relative mt-2.5 h-[52px] overflow-hidden rounded-lg border transition-colors duration-500',
        water.frame
      )}
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 360 54"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g className="sensor-wave-slow">
          <path d={BACK_WAVE} className={water.back} />
        </g>
        <g className="sensor-wave-fast">
          <path d={FRONT_WAVE} className={water.front} />
        </g>
      </svg>

      <span
        className={cn(
          'absolute left-2.5 top-2 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm',
          water.pill
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', water.dot)} aria-hidden="true" />
        {offline
          ? 'Probe offline'
          : tone === 'critical'
            ? 'Probe · polluted'
            : tone === 'warning'
              ? 'Probe · warning'
              : 'Probe in river'}
      </span>

      <svg
        className={cn('absolute right-3 top-0 h-full w-[46px]', offline && 'opacity-60')}
        viewBox="0 0 46 54"
        aria-hidden="true"
      >
        <line x1="23" y1="0" x2="23" y2="19" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="13" y="17" width="20" height="23" rx="6" fill="#263746" stroke="#0F172A" strokeWidth="1.5" />
        <rect x="17" y="21" width="4" height="14" rx="2" fill="#94A3B8" opacity="0.55" />
        <circle cx="23" cy="40" r="3.4" fill={water.tip} stroke="#0F172A" strokeWidth="1" />
        <ellipse
          cx="23"
          cy="41"
          rx="15"
          ry="3.6"
          fill="none"
          stroke={water.ripple}
          strokeWidth="1.4"
          opacity="0.75"
        />
        <ellipse
          cx="23"
          cy="41"
          rx="22"
          ry="5.6"
          fill="none"
          stroke={water.ripple}
          strokeWidth="1.1"
          opacity="0.35"
        />
      </svg>
    </div>
  );
}

interface StationCardProps {
  node: Node;
  index: number;
  reading?: Reading;
}

function StationCard({ node, index, reading }: StationCardProps) {
  const effectiveStatus = getEffectiveNodeStatus(node);
  const offline = effectiveStatus === 'offline';
  const suspicious = effectiveStatus === 'suspicious';

  const chips = PARAMETER_ORDER.map((parameter) => {
    const raw = reading?.[parameter];
    const value =
      !offline && typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    const severity: ParameterSeverity =
      value === null ? 'normal' : getParameterSeverity(parameter, value);
    return { parameter, value, severity };
  });

  const tone = getStationTone({
    offline,
    suspicious,
    severities: chips.filter((chip) => chip.value !== null).map((chip) => chip.severity),
  });

  const wqi =
    !offline && reading?.wqi !== undefined && reading?.wqi !== null
      ? formatMetric(reading.wqi, 1)
      : '--';
  const readingTime = formatTimeHMS(reading?.timestamp ?? node.last_seen);
  const location = node.location?.trim();

  return (
    <article
      aria-label={`${node.name} sensor station`}
      className={cn(
        'relative flex h-full flex-col rounded-xl border bg-surface p-3 shadow-sm transition-all duration-500',
        CARD_STYLES[tone]
      )}
    >
      <div className="flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Station {String(index + 1).padStart(2, '0')}
            {location ? ` · ${location}` : ''}
          </p>
          <h3 className="truncate text-[14px] font-semibold leading-snug text-ink">{node.name}</h3>
        </div>
        <NodeStatusBadge status={effectiveStatus} />
      </div>

      {/* ESP32 board stage */}
      <div
        className={cn(
          'relative mt-2.5 overflow-hidden rounded-lg border px-2.5 pb-2 pt-2 transition-colors duration-500',
          STAGE_STYLES[tone]
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#9DBBC0_0.8px,transparent_0.8px)] [background-size:10px_10px]"
          aria-hidden="true"
        />
        <div className="relative flex items-center justify-between gap-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
          <span className="inline-flex items-center gap-1">
            <Cpu className="h-3 w-3" aria-hidden="true" />
            ESP32 · Wi-Fi
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 text-[10px] font-medium normal-case tracking-normal',
              TONE_TEXT[tone]
            )}
          >
            {offline ? (
              <WifiOff className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Wifi className="h-3 w-3" aria-hidden="true" />
            )}
            {TONE_LABEL[tone]}
          </span>
        </div>

        <div className="relative flex justify-center py-1">
          <Esp32Board tone={tone} className="h-[96px] w-auto" />
        </div>

        <div className="relative flex items-center justify-between gap-2 text-[10.5px] text-ink-secondary">
          <span className="tabular-nums">
            WQI <span className="font-medium text-ink">{wqi}</span>
          </span>
          <span className="truncate tabular-nums">
            {offline ? `last seen ${readingTime}` : `reading ${readingTime}`}
          </span>
        </div>
      </div>

      {/* Sensor chips */}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {chips.map(({ parameter, value, severity }) => {
          const spec = PARAMETER_THRESHOLDS[parameter];
          const Icon = CHIP_ICONS[parameter];
          const chipTone: ChipTone = offline ? 'offline' : value === null ? 'normal' : severity;
          const displayValue =
            offline || value === null ? '--' : formatMetric(value, spec.decimals);
          const unitText = spec.unit ? ` ${spec.unit}` : '';
          const stateText = offline ? 'offline' : chipTone === 'normal' ? 'in safe range' : chipTone;

          return (
            <div
              key={parameter}
              role="group"
              aria-label={`${spec.label}: ${displayValue}${unitText}, ${stateText}`}
              title={`${spec.label}: ${spec.description}`}
              className={cn(
                'rounded-lg border px-2.5 py-2 transition-colors duration-300',
                CHIP_STYLES[chipTone]
              )}
            >
              <div
                className={cn(
                  'flex items-center gap-1.5 text-[10.5px] font-medium leading-none',
                  CHIP_LABEL_STYLES[chipTone]
                )}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{spec.label}</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span
                  className={cn(
                    'tabular-nums text-[17px] font-semibold leading-none tracking-tight',
                    CHIP_VALUE_STYLES[chipTone]
                  )}
                >
                  {displayValue}
                </span>
                {!offline && value !== null && spec.unit && (
                  <span
                    className={cn(
                      'text-[10px] font-medium',
                      CHIP_LABEL_STYLES[chipTone]
                    )}
                  >
                    {spec.unit}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <RiverProbe tone={tone} />
    </article>
  );
}

/**
 * Visual field view of the three ESP32 sensor stations. Everything shown here
 * is derived from the live nodes, latest readings and node statuses returned by
 * the FastAPI backend, so the board reacts to the same data as the rest of the
 * dashboard.
 */
export function LiveSensorBoard({
  nodes,
  readingsByNodeId,
  isLoading,
  sampleMode = false,
}: LiveSensorBoardProps) {
  const orderedNodes = useMemo(
    () =>
      [...nodes].sort(
        (a, b) => (a.upstream_order ?? 999) - (b.upstream_order ?? 999)
      ),
    [nodes]
  );

  const latestReading = useMemo(
    () => findLatestReading(orderedNodes, readingsByNodeId),
    [orderedNodes, readingsByNodeId]
  );
  const latestNode = latestReading
    ? nodes.find((node) => node.node_id === latestReading.node_id)
    : undefined;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-wrap pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Live sensor board</CardTitle>
            <Badge
              variant={sampleMode ? 'warning' : 'normal'}
              shape="pill"
              className="gap-1.5 px-2.5 py-0.5 text-[11px]"
            >
              {!sampleMode && (
                <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-status-normal-fg opacity-60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-status-normal-fg" />
                </span>
              )}
              {sampleMode ? 'Sample data' : 'Live stream'}
            </Badge>
          </div>
          <p className="mt-1 max-w-2xl text-[12.5px] text-ink-secondary">
            ESP32 sensor stations along the river. Readings arrive through the same API
            contract real hardware will use.
          </p>
        </div>
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-secondary"
          aria-label="Sensor board colour legend"
        >
          {LEGEND.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={cn('h-2 w-2 rounded-full', item.dot)} aria-hidden="true" />
              {item.label}
            </span>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        <div className="relative overflow-hidden rounded-2xl border border-[#D9E8EA] bg-gradient-to-br from-[#EEF7F8] via-[#F5FAFB] to-[#EAF3F5] p-3 sm:p-4">
          <div
            className="mb-3 hidden items-center gap-3 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted xl:flex"
            aria-hidden="true"
          >
            <span>Upstream</span>
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#A9C9CD] to-transparent" />
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium normal-case tracking-normal text-ink-secondary">
              River flow
              <ArrowRight className="h-3 w-3" />
            </span>
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#A9C9CD] to-transparent" />
            <span>Downstream</span>
          </div>

          {isLoading && nodes.length === 0 ? (
            <div className="flex flex-wrap justify-center gap-3.5">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="h-[350px] w-full animate-pulse rounded-xl border border-border bg-surface md:w-[calc(50%-0.4375rem)] xl:w-[calc(33.333%-0.5834rem)]"
                />
              ))}
            </div>
          ) : nodes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-10 text-center text-sm text-ink-secondary">
              No monitoring stations configured yet.
            </p>
          ) : (
            <div className="flex flex-wrap justify-center gap-3.5">
              {orderedNodes.map((node, index) => (
                <div
                  key={node.node_id}
                  className="w-full md:w-[calc(50%-0.4375rem)] xl:w-[calc(33.333%-0.5834rem)]"
                >
                  <StationCard
                    node={node}
                    index={index}
                    reading={readingsByNodeId[node.node_id]}
                  />
                </div>
              ))}
            </div>
          )}

          <DevicePayloadTicker
            reading={latestReading}
            node={latestNode}
            isLoading={isLoading}
            sampleMode={sampleMode}
          />
        </div>
      </CardContent>
    </Card>
  );
}
