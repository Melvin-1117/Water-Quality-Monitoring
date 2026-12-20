export type NodeStatus = 'normal' | 'suspicious' | 'offline';

export interface Reading {
  node_id: string;
  timestamp: string; // ISO string
  ph: number;
  dissolved_oxygen: number;
  turbidity: number;
  temperature: number;
}

export interface Node {
  node_id: string;
  name: string;
  location: string;
  status: NodeStatus;
  last_seen: string; // ISO string
}

export type AlertSeverity = 'low' | 'medium' | 'high';

export interface Alert {
  id: string;
  node_id: string;
  severity: AlertSeverity;
  message: string;
  created_at: string; // ISO string
  resolved: boolean;
}

export interface FLStatus {
  round: number;
  total_rounds: number;
  clients_active: number;
  clients_total: number;
  aggregation: string;
  last_aggregation_at: string; // ISO string
  global_f1: number | null;
}

export interface FLRound {
  round: number;
  clients_participating: number;
  clients_total: number;
  aggregated_at: string; // ISO string
  local_f1_avg: number | null;
  global_f1: number | null;
  global_loss: number | null;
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
