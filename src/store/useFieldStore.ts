import { create } from "zustand";
import type {
  AddressNode,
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

  addressSpace: AddressNode[];
  selectedNodeId: string | null;
  watchedNodeIds: string[];
  liveValues: Record<string, NodeUpdate>;
  trendHistory: TrendPoint[];
  trendPaused: boolean;
  logs: EventLogEntry[];

  setProtocol: (p: FieldProtocol) => void;
  setEndpoint: (ep: string) => void;
  setSimulator: (sim: boolean) => void;
  setConnected: (c: boolean) => void;
  setLang: (lang: UiLang) => void;
  setAddressSpace: (tree: AddressNode[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  toggleWatchNode: (id: string) => void;
  toggleTrendPaused: () => void;
  ingestUpdates: (updates: NodeUpdate[]) => void;
  pushLog: (level: "info" | "ok" | "error", message: string) => void;
}

let logIdSeq = 1;

export const useFieldStore = create<FieldStore>((set) => ({
  connected: false,
  protocol: "opc_ua",
  endpoint: DEFAULT_ENDPOINTS.opc_ua,
  simulator: true,
  lang: loadLang(),

  addressSpace: [],
  selectedNodeId: "ns=2;s=Line1.Oven.Setpoint",
  watchedNodeIds: DEFAULT_WATCHED.opc_ua,
  liveValues: {},
  trendHistory: [],
  trendPaused: false,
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
  toggleTrendPaused: () => set((s) => ({ trendPaused: !s.trendPaused })),

  ingestUpdates: (updates) =>
    set((s) => {
      const nextLive = { ...s.liveValues };
      const pointVals: Record<string, number> = {};
      let ts = Date.now();
      for (const u of updates) {
        nextLive[u.node_id] = u;
        pointVals[u.node_id] = u.value;
        ts = u.timestamp_ms;
      }

      let nextTrend = s.trendHistory;
      if (!s.trendPaused && updates.length > 0) {
        const appended = [...s.trendHistory, { timestamp_ms: ts, values: pointVals }];
        nextTrend =
          appended.length > MAX_TREND_POINTS
            ? appended.slice(appended.length - MAX_TREND_POINTS)
            : appended;
      }

      return { liveValues: nextLive, trendHistory: nextTrend };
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
