import React from "react";
import { Download, Network, Play, Radar, Square } from "lucide-react";
import { isTauriRuntime, useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";
import {
  connectSession,
  disconnectSession,
  loadAddressSpace,
  scanBacnetLan,
} from "../lib/fieldBridge";
import type { FieldProtocol } from "../types/field";

interface TopBarProps {
  onOpenPalette: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenPalette }) => {
  const {
    connected,
    protocol,
    endpoint,
    simulator,
    securityPolicy,
    s7Rack,
    s7Slot,
    lang,
    watchedNodeIds,
    alarmRules,
    setProtocol,
    setEndpoint,
    setSimulator,
    setSecurityPolicy,
    setS7RackSlot,
    setLang,
  } = useFieldStore();
  const t = I18N[lang];
  const native = isTauriRuntime();

  const handleProtocolChange = (next: FieldProtocol) => {
    setProtocol(next);
    loadAddressSpace(next);
  };

  const handleExport = () => {
    const cfg = {
      version: "0.2.0",
      protocol,
      endpoint,
      simulator,
      securityPolicy,
      s7Rack,
      s7Slot,
      watchedNodeIds,
      alarmRules,
    };
    const blob = new Blob([JSON.stringify(cfg, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fieldlens-workspace.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <header className="h-12 bg-slate-900/95 border-b border-slate-800 px-3 flex items-center justify-between gap-3 select-none shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-md bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-sm shadow-emerald-500/20">
          <Network className="w-4 h-4 text-slate-950 stroke-[2.5]" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-semibold text-sm tracking-tight text-slate-100">
            FieldLens
          </span>
          <span className="text-[10px] text-slate-400 font-mono">v0.2.0</span>
        </div>
        <span
          className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono border ${
            native
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
              : "bg-amber-500/10 text-amber-300 border-amber-500/30"
          }`}
        >
          {native ? t.rustEngine : t.browserPreview}
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <select
          disabled={connected}
          value={protocol}
          onChange={(e) => handleProtocolChange(e.target.value as FieldProtocol)}
          className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
        >
          <option value="opc_ua">OPC-UA (opc.tcp)</option>
          <option value="bacnet_ip">BACnet/IP (UDP 47808)</option>
          <option value="siemens_s7">Siemens S7 (Port 102)</option>
        </select>

        <input
          disabled={connected}
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono text-xs text-slate-200 w-48 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
        />

        {protocol === "opc_ua" && (
          <select
            disabled={connected}
            value={securityPolicy}
            onChange={(e) =>
              setSecurityPolicy(e.target.value as "None" | "Basic256Sha256")
            }
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px] text-slate-300 disabled:opacity-50"
          >
            <option value="None">Sec: None</option>
            <option value="Basic256Sha256">Basic256Sha256</option>
          </select>
        )}

        {protocol === "bacnet_ip" && (
          <button
            onClick={() => scanBacnetLan()}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-emerald-300"
          >
            <Radar className="w-3.5 h-3.5" />
            {t.bacnetScan}
          </button>
        )}

        {protocol === "siemens_s7" && (
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded px-2 py-1 font-mono text-[11px] text-slate-300">
            <span>R</span>
            <input
              disabled={connected}
              type="number"
              min={0}
              max={7}
              value={s7Rack}
              onChange={(e) => setS7RackSlot(Number(e.target.value), s7Slot)}
              className="w-8 bg-slate-900 rounded px-1 text-center text-slate-100"
            />
            <span>S</span>
            <input
              disabled={connected}
              type="number"
              min={0}
              max={15}
              value={s7Slot}
              onChange={(e) => setS7RackSlot(s7Rack, Number(e.target.value))}
              className="w-8 bg-slate-900 rounded px-1 text-center text-slate-100"
            />
          </div>
        )}

        <label className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-[11px] text-slate-300 cursor-pointer">
          <input
            disabled={connected}
            type="checkbox"
            checked={simulator}
            onChange={(e) => setSimulator(e.target.checked)}
            className="accent-emerald-400"
          />
          {t.simulatorMode}
        </label>

        <button
          onClick={() => (connected ? disconnectSession() : connectSession())}
          className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-colors ${
            connected
              ? "bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40"
              : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
          }`}
        >
          {connected ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              {t.disconnect}
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              {t.connect}
            </>
          )}
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
          className="px-2 py-1 rounded bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-[10px] font-mono text-emerald-300"
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
        <button
          onClick={onOpenPalette}
          className="px-2 py-1 rounded bg-slate-950 border border-slate-800 hover:border-slate-600 text-[10px] font-mono text-slate-400 hover:text-slate-200"
        >
          Ctrl+K
        </button>
        <button
          onClick={handleExport}
          title={t.exportWs}
          className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
