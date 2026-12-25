export type FieldProtocol = "opc_ua" | "bacnet_ip" | "siemens_s7";
export type NodeClass = "object" | "variable" | "method";
export type StatusQuality = "good" | "uncertain" | "bad";
export type UiLang = "zh" | "en";

export interface AddressNode {
  node_id: string;
  parent_id: string | null;
  display_name: string;
  browse_name: string;
  node_class: NodeClass;
  data_type: string;
  writable: boolean;
  unit: string;
  description: string;
  value: number;
  display_value: string;
  quality: StatusQuality;
  status_code: string;
  children: AddressNode[];
}

export interface NodeUpdate {
  node_id: string;
  display_name: string;
  data_type: string;
  value: number;
  display_value: string;
  unit: string;
  quality: StatusQuality;
  status_code: string;
  timestamp_ms: number;
}

export interface TickPayload {
  protocol: FieldProtocol;
  updates: NodeUpdate[];
}

export interface TrendPoint {
  timestamp_ms: number;
  values: Record<string, number>;
}

export interface EventLogEntry {
  id: number;
  time: string;
  level: "info" | "ok" | "error";
  message: string;
}

export interface AlarmRule {
  nodeId: string;
  highLimit?: number;
  lowLimit?: number;
  enabled: boolean;
}

export interface AlarmEvent {
  id: number;
  timestamp_ms: number;
  node_id: string;
  display_name: string;
  value: number;
  threshold_type: "HIGH" | "LOW";
  limit: number;
  acknowledged: boolean;
}

export interface DiscoveredBacnetDevice {
  device_id: number;
  ip_addr: string;
  max_apdu: number;
  summary: string;
}
