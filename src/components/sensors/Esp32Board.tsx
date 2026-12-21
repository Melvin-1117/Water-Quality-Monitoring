import { useId } from 'react';
import type { StationTone } from '@/lib/sensorBoard';
import { cn } from '@/lib/utils';

interface Esp32BoardProps {
  tone: StationTone;
  className?: string;
}

const TONE_STYLE: Record<
  StationTone,
  { led: string; halo: string; wifi: string; wifiOpacity: number; pulse: boolean }
> = {
  normal: { led: '#34D399', halo: '#34D399', wifi: '#5EEAD4', wifiOpacity: 0.95, pulse: false },
  warning: { led: '#FBBF24', halo: '#F59E0B', wifi: '#FCD34D', wifiOpacity: 0.95, pulse: false },
  critical: { led: '#FF6B4A', halo: '#FF6B4A', wifi: '#FFA08A', wifiOpacity: 1, pulse: true },
  offline: { led: '#64748B', halo: 'transparent', wifi: '#64748B', wifiOpacity: 0.35, pulse: false },
};

const TOP_PINS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Small ESP32-style dev-board illustration. Purely decorative hardware visual:
 * the status LED and Wi-Fi arcs follow the station tone, while all real data
 * is rendered as live text in the surrounding sensor board.
 */
export function Esp32Board({ tone, className }: Esp32BoardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pcbId = `pcb-${uid}`;
  const shieldId = `shield-${uid}`;
  const usbId = `usb-${uid}`;
  const palette = TONE_STYLE[tone];
  const offline = tone === 'offline';

  return (
    <svg
      viewBox="0 0 220 132"
      role="img"
      aria-label={`ESP32 sensor board, status ${tone}`}
      className={cn('select-none overflow-visible', offline && 'saturate-[0.3]', className)}
    >
      <defs>
        <linearGradient id={pcbId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#263A4C" />
          <stop offset="55%" stopColor="#172532" />
          <stop offset="100%" stopColor="#0F1821" />
        </linearGradient>
        <linearGradient id={shieldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="55%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={usbId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>

      {/* Wi-Fi telemetry arcs above the antenna side of the board */}
      <g
        fill="none"
        stroke={palette.wifi}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity={palette.wifiOpacity}
        strokeDasharray={offline ? '3 3.5' : undefined}
      >
        <path d="M 180 31 A 7 7 0 0 1 190 31" />
        <path d="M 176 27 A 12.5 12.5 0 0 1 194 27" />
        <path d="M 172 23 A 18 18 0 0 1 198 23" />
      </g>
      <circle cx="185" cy="34" r="2.3" fill={palette.wifi} opacity={palette.wifiOpacity} />

      {/* Board shadow + PCB */}
      <rect x="22" y="26" width="182" height="88" rx="12" fill="#0F172A" opacity="0.18" />
      <rect
        x="20"
        y="22"
        width="182"
        height="88"
        rx="12"
        fill={`url(#${pcbId})`}
        stroke="#0A1118"
        strokeWidth="1.2"
      />
      <rect
        x="23"
        y="25"
        width="176"
        height="82"
        rx="10"
        fill="none"
        stroke="#FFFFFF"
        opacity="0.07"
      />

      {/* Gold PCB traces */}
      <g fill="none" stroke="#D6A84F" strokeWidth="1.1" strokeLinecap="round" opacity="0.38">
        <path d="M 34 60 H 47 V 55" />
        <path d="M 112 58 H 128 V 70 H 139" />
        <path d="M 100 74 H 120 V 90 H 139" />
        <path d="M 52 75 H 58" />
        <path d="M 106 40 V 46" />
      </g>

      {/* Micro-USB connector */}
      <rect x="6" y="52" width="25" height="27" rx="4" fill={`url(#${usbId})`} stroke="#64748B" strokeWidth="1" />
      <rect x="10" y="58" width="7" height="15" rx="2" fill="#26303B" />
      <rect x="12" y="61" width="3" height="9" rx="1" fill="#475569" />

      {/* Pin headers */}
      <rect x="52" y="25.5" width="84" height="11" rx="3" fill="#0B131C" stroke="#2D4053" strokeWidth="0.8" />
      <rect x="52" y="95.5" width="84" height="11" rx="3" fill="#0B131C" stroke="#2D4053" strokeWidth="0.8" />
      {TOP_PINS.map((pin) => (
        <g key={pin}>
          <rect x={55 + pin * 8} y="27.6" width="4.4" height="6.4" rx="1.1" fill="#E3B458" />
          <rect x={55 + pin * 8} y="97.6" width="4.4" height="6.4" rx="1.1" fill="#E3B458" />
        </g>
      ))}

      {/* Status LED with halo (pulses while critical) */}
      {!offline && (
        <circle
          cx="39"
          cy="48"
          r="9.5"
          fill={palette.halo}
          opacity="0.24"
          className={cn(palette.pulse && 'motion-safe:animate-ping')}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
      )}
      <circle cx="39" cy="48" r="4.7" fill={palette.led} stroke="#0B1219" strokeWidth="1" />
      <circle cx="37.7" cy="46.6" r="1.35" fill="#FFFFFF" opacity="0.65" />

      {/* Buttons: EN and BOOT */}
      <g fill="#CBD5E1" stroke="#64748B" strokeWidth="0.7">
        <rect x="62" y="42" width="11" height="7.5" rx="2" />
        <rect x="62" y="82.5" width="11" height="7.5" rx="2" />
      </g>
      <g fill="#F8FAFC" opacity="0.75">
        <rect x="64" y="43.5" width="7" height="2" rx="0.8" />
        <rect x="64" y="84" width="7" height="2" rx="0.8" />
      </g>

      {/* USB-UART bridge chip */}
      <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
        <path d="M 84 53 H 80 M 84 57 H 80 M 84 61 H 80 M 84 65 H 80" />
        <path d="M 101 53 H 105 M 101 57 H 105 M 101 61 H 105 M 101 65 H 105" />
      </g>
      <rect x="84" y="49" width="17" height="17" rx="2.5" fill="#0B131C" stroke="#3B4F63" strokeWidth="0.9" />
      <circle cx="88" cy="53" r="1" fill="#64748B" />

      {/* Crystal, regulator and SMD passives */}
      <rect x="64" y="62" width="12" height="6" rx="3" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.6" />
      <rect x="37" y="71" width="12" height="3" rx="1" fill="#94A3B8" opacity="0.85" />
      <rect x="34" y="73.5" width="18" height="12.5" rx="2" fill="#0F172A" stroke="#3B4F63" strokeWidth="0.9" />
      <g fill="#C7A56B">
        <rect x="34" y="60" width="8" height="3.5" rx="1" />
        <rect x="48" y="60" width="5" height="3.5" rx="1" />
      </g>
      <rect x="111" y="44" width="9" height="4" rx="1" fill="#B08968" />
      <rect x="122" y="78" width="8" height="8" rx="1.5" fill="#0B131C" stroke="#3B4F63" strokeWidth="0.7" />

      {/* Test pads */}
      <g fill="#E3B458" opacity="0.85">
        <circle cx="100" cy="84.5" r="1.7" />
        <circle cx="108" cy="84.5" r="1.7" />
        <circle cx="116" cy="84.5" r="1.7" />
      </g>

      {/* RF shield / ESP32 module */}
      <rect x="139" y="33" width="46" height="64" rx="6" fill={`url(#${shieldId})`} stroke="#7B8A99" strokeWidth="1" />
      <rect x="142" y="36" width="40" height="58" rx="4" fill="none" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.5" />
      <g fill="none" stroke="#475569" strokeWidth="0.8">
        <circle cx="162" cy="44" r="3.2" />
        <path d="M 160.4 44 H 163.6 M 162 42.4 V 45.6" />
      </g>
      <text
        x="162"
        y="61.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        letterSpacing="0.3"
        fill="#1E293B"
      >
        ESP32
      </text>
      <text x="162" y="70" textAnchor="middle" fontSize="4.2" letterSpacing="0.5" fill="#475569">
        WROOM-32
      </text>
      <g fill="#64748B" opacity="0.8">
        <rect x="152" y="78" width="4" height="2" rx="0.5" />
        <rect x="159" y="78" width="4" height="2" rx="0.5" />
        <rect x="168" y="78" width="4" height="2" rx="0.5" />
      </g>

      {/* PCB antenna meander */}
      <path
        d="M 190 46 h 6 v 4 h -6 v 4 h 6 v 4 h -6 v 4 h 6 v 4 h -6 v 4 h 6 v 4 h -6 v 4 h 6"
        fill="none"
        stroke="#E3B458"
        strokeWidth="1.3"
        strokeLinejoin="round"
        opacity={offline ? 0.35 : 0.9}
      />
    </svg>
  );
}
