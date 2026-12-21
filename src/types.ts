export type NodeStatus = 'normal' | 'suspicious' | 'offline';

export interface Reading {
  node_id: string;
  timestamp: string; // ISO string
  ph: number;
  dissolved_oxygen: number;
  turbidity: number;
  temperature: number;
  ec?: number | null;
  wqi?: number | null;
  wqi_category?: string | null;
  source?: string | null;
}

export interface Node {
  node_id: string;
  name: string;
  location: string;
  status: NodeStatus;
  last_seen: string; // ISO string
  upstream_order?: number;
  lat?: number | null;
  lng?: number | null;
}

export type AlertSeverity = 'low' | 'medium' | 'high';

export interface Alert {
  id: string;
  node_id: string;
  severity: AlertSeverity;
  message: string;
  created_at: string; // ISO string
  resolved: boolean;
  parameter?: string;
  value?: number | null;
  threshold_text?: string | null;
  acknowledged?: boolean;
  resolved_at?: string | null;
}

export interface DashboardSummary {
  nodes_total: number;
  nodes_online: number;
  nodes_suspicious: number;
  nodes_offline: number;
  active_alerts: number;
  readings_today: number;
  avg_wqi: number | null;
  avg_wqi_category: string | null;
  updated_at: string;
}

export type WaterParameter = 'ph' | 'dissolved_oxygen' | 'turbidity' | 'temperature';

export interface ParameterThreshold {
  key: WaterParameter;
  label: string;
  unit: string;
  min?: number;
  max?: number;
  decimals: number;
  description: string;
}

export interface SimNodeStatus {
  mode: string;
  offline: boolean;
  event_tick: number;
  offline_remaining_seconds: number | null;
}

export interface SimStatus {
  running: boolean;
  interval_seconds: number;
  tick: number;
  autopilot: boolean;
  nodes: Record<string, SimNodeStatus>;
}

export interface ApiMessage {
  ok?: boolean;
  message?: string;
}
