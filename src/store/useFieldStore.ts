import { create } from "zustand";
import type {
  AddressNode,
  AlarmEvent,
  AlarmRule,
  EventLogEntry,
  FieldProtocol,
  NodeUpdate,
  TrendPoint,
  UiLang,
} from "../types/field";

const MAX_TREND_POINTS = 300;

export const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const loadLang = (): UiLang => {
  try {
    const v = window.localStorage.getItem("fieldlens_lang");
    if (v === "en" || v === "zh") return v;
  } catch {
    // ignore
  }
  return "zh";
};

export const DEFAULT_ENDPOINTS: Record<FieldProtocol, string> = {
  opc_ua: "opc.tcp://127.0.0.1:4840",
  bacnet_ip: "192.168.1.255:47808",
  siemens_s7: "192.168.1.20:102",
};

export const DEFAULT_WATCHED: Record<FieldProtocol, string[]> = {
  opc_ua: [
    "ns=2;s=Line1.CNC.SpindleRPM",
    "ns=2;s=Line1.CNC.SpindleLoad",
    "ns=2;s=Line1.Oven.Temperature",
    "ns=2;s=Line1.Energy.ActivePower",
  ],
  bacnet_ip: [
    "bacnet:1001/AI:1",
    "bacnet:1001/AI:2",
    "bacnet:1001/AI:3",
    "bacnet:1002/AI:1",
  ],
  siemens_s7: [
    "s7:DB1.DBD0",
    "s7:DB1.DBD4",
    "s7:DB1.DBD8",
    "s7:DB1.DBW12",
  ],
};

interface FieldStore {
  connected: boolean;
  protocol: FieldProtocol;
  endpoint: string;
  simulator: boolean;
  lang: UiLang;
  securityPolicy: "None" | "Basic256Sha256";
  s7Rack: number;
  s7Slot: number;

  addressSpace: AddressNode[];
  selectedNodeId: string | null;
  watchedNodeIds: string[];
  liveValues: Record<string, NodeUpdate>;
  trendHistory: TrendPoint[];
  trendPaused: boolean;
  recording: boolean;
  recordedPoints: TrendPoint[];
  replayMode: boolean;
  alarmRules: Record<string, AlarmRule>;
  alarms: AlarmEvent[];
  logs: EventLogEntry[];

  setProtocol: (p: FieldProtocol) => void;
  setEndpoint: (ep: string) => void;
  setSimulator: (sim: boolean) => void;
  setSecurityPolicy: (p: "None" | "Basic256Sha256") => void;
  setS7RackSlot: (rack: number, slot: number) => void;
  setConnected: (c: boolean) => void;
  setLang: (lang: UiLang) => void;
  setAddressSpace: (tree: AddressNode[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  toggleWatchNode: (id: string) => void;
  setWatchedNodes: (ids: string[]) => void;
  toggleTrendPaused: () => void;
  toggleRecording: () => void;
  loadReplayPoints: (points: TrendPoint[]) => void;
  exitReplayMode: () => void;
  setAlarmRule: (rule: AlarmRule) => void;
  ackAlarm: (id: number) => void;
  ackAllAlarms: () => void;
  clearAlarms: () => void;
  ingestUpdates: (updates: NodeUpdate[]) => void;
  pushLog: (level: "info" | "ok" | "error", message: string) => void;
}

let logIdSeq = 1;
let alarmIdSeq = 1;
const lastAlarmAt: Record<string, number> = {};

export const useFieldStore = create<FieldStore>((set) => ({
  connected: false,
  protocol: "opc_ua",
  endpoint: DEFAULT_ENDPOINTS.opc_ua,
  simulator: true,
  lang: loadLang(),
  securityPolicy: "None",
  s7Rack: 0,
  s7Slot: 1,

  addressSpace: [],
  selectedNodeId: "ns=2;s=Line1.Oven.Setpoint",
  watchedNodeIds: DEFAULT_WATCHED.opc_ua,
  liveValues: {},
  trendHistory: [],
  trendPaused: false,
  recording: false,
  recordedPoints: [],
  replayMode: false,
  alarmRules: {
    "ns=2;s=Line1.Oven.Temperature": {
      nodeId: "ns=2;s=Line1.Oven.Temperature",
      highLimit: 188.5,
      lowLimit: 175.0,
      enabled: true,
    },
    "bacnet:1001/AI:3": {
      nodeId: "bacnet:1001/AI:3",
      highLimit: 690,
      enabled: true,
    },
  },
  alarms: [],
  logs: [
    {
      id: 0,
      time: new Date().toTimeString().slice(0, 8),
      level: "info",
      message: "FieldLens ready. Click Connect to browse Address Space.",
    },
  ],

  setProtocol: (protocol) =>
    set({
      protocol,
      endpoint: DEFAULT_ENDPOINTS[protocol],
      watchedNodeIds: DEFAULT_WATCHED[protocol],
      trendHistory: [],
      liveValues: {},
    }),
  setEndpoint: (endpoint) => set({ endpoint }),
  setSimulator: (simulator) => set({ simulator }),
  setSecurityPolicy: (securityPolicy) => set({ securityPolicy }),
  setS7RackSlot: (s7Rack, s7Slot) => set({ s7Rack, s7Slot }),
  setConnected: (connected) => set({ connected }),
  setLang: (lang) => {
    try {
      window.localStorage.setItem("fieldlens_lang", lang);
    } catch {
      // ignore
    }
    set({ lang });
  },
  setAddressSpace: (addressSpace) => set({ addressSpace }),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  toggleWatchNode: (id) =>
    set((s) => ({
      watchedNodeIds: s.watchedNodeIds.includes(id)
        ? s.watchedNodeIds.filter((x) => x !== id)
        : [...s.watchedNodeIds, id],
    })),
  setWatchedNodes: (watchedNodeIds) => set({ watchedNodeIds }),
  toggleTrendPaused: () => set((s) => ({ trendPaused: !s.trendPaused })),
  toggleRecording: () =>
    set((s) => ({
      recording: !s.recording,
      recordedPoints: !s.recording ? [] : s.recordedPoints,
    })),
  loadReplayPoints: (points) =>
    set({
      replayMode: true,
      trendPaused: true,
      trendHistory: points.slice(-MAX_TREND_POINTS),
    }),
  exitReplayMode: () => set({ replayMode: false, trendPaused: false }),
  setAlarmRule: (rule) =>
    set((s) => ({
      alarmRules: { ...s.alarmRules, [rule.nodeId]: rule },
    })),
  ackAlarm: (id) =>
    set((s) => ({
      alarms: s.alarms.map((a) =>
        a.id === id ? { ...a, acknowledged: true } : a
      ),
    })),
  ackAllAlarms: () =>
    set((s) => ({
      alarms: s.alarms.map((a) => ({ ...a, acknowledged: true })),
    })),
  clearAlarms: () => set({ alarms: [] }),

  ingestUpdates: (updates) =>
    set((s) => {
      const nextLive = { ...s.liveValues };
      const pointVals: Record<string, number> = {};
      let ts = Date.now();
      const newAlarms: AlarmEvent[] = [];

      for (const u of updates) {
        nextLive[u.node_id] = u;
        pointVals[u.node_id] = u.value;
        ts = u.timestamp_ms;

        const rule = s.alarmRules[u.node_id];
        if (rule?.enabled) {
          const prevTs = lastAlarmAt[u.node_id] ?? 0;
          if (ts - prevTs > 4000) {
            if (rule.highLimit !== undefined && u.value > rule.highLimit) {
              lastAlarmAt[u.node_id] = ts;
              newAlarms.push({
                id: alarmIdSeq++,
                timestamp_ms: ts,
                node_id: u.node_id,
                display_name: u.display_name,
                value: u.value,
                threshold_type: "HIGH",
                limit: rule.highLimit,
                acknowledged: false,
              });
            } else if (rule.lowLimit !== undefined && u.value < rule.lowLimit) {
              lastAlarmAt[u.node_id] = ts;
              newAlarms.push({
                id: alarmIdSeq++,
                timestamp_ms: ts,
                node_id: u.node_id,
                display_name: u.display_name,
                value: u.value,
                threshold_type: "LOW",
                limit: rule.lowLimit,
                acknowledged: false,
              });
            }
          }
        }
      }

      const pt: TrendPoint = { timestamp_ms: ts, values: pointVals };
      let nextTrend = s.trendHistory;
      if (!s.trendPaused && !s.replayMode && updates.length > 0) {
        const appended = [...s.trendHistory, pt];
        nextTrend =
          appended.length > MAX_TREND_POINTS
            ? appended.slice(appended.length - MAX_TREND_POINTS)
            : appended;
      }

      const nextRecorded =
        s.recording && updates.length > 0
          ? [...s.recordedPoints, pt].slice(-5000)
          : s.recordedPoints;

      const nextAlarms =
        newAlarms.length > 0
          ? [...newAlarms, ...s.alarms].slice(0, 200)
          : s.alarms;

      return {
        liveValues: nextLive,
        trendHistory: nextTrend,
        recordedPoints: nextRecorded,
        alarms: nextAlarms,
      };
    }),

  pushLog: (level, message) =>
    set((s) => ({
      logs: [
        {
          id: logIdSeq++,
          time: new Date().toTimeString().slice(0, 8),
          level,
          message,
        },
        ...s.logs,
      ].slice(0, 80),
    })),
}));
