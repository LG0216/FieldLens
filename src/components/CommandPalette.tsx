import React, { useEffect, useState } from "react";
import {
  BellOff,
  Circle,
  Pause,
  Play,
  Radar,
  Search,
  Square,
} from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";
import {
  connectSession,
  disconnectSession,
  loadAddressSpace,
  scanBacnetLan,
} from "../lib/fieldBridge";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
}) => {
  const [query, setQuery] = useState("");
  const {
    connected,
    trendPaused,
    recording,
    lang,
    toggleTrendPaused,
    toggleRecording,
    ackAllAlarms,
    setProtocol,
  } = useFieldStore();
  const t = I18N[lang];

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  if (!open) return null;

  const actions = [
    {
      id: "conn",
      label: connected
        ? lang === "zh"
          ? "断开当前连接"
          : "Disconnect Active Session"
        : lang === "zh"
          ? "连接当前端点"
          : "Connect Active Endpoint",
      hint: "Session",
      icon: connected ? Square : Play,
      run: () => (connected ? disconnectSession() : connectSession()),
    },
    {
      id: "trend",
      label: trendPaused
        ? lang === "zh"
          ? "恢复趋势图实时刷新"
          : "Resume Live Trend Chart"
        : lang === "zh"
          ? "冻结趋势图画面"
          : "Freeze Trend Chart",
      hint: "Trend",
      icon: trendPaused ? Play : Pause,
      run: () => toggleTrendPaused(),
    },
    {
      id: "rec",
      label: recording
        ? lang === "zh"
          ? "停止数据录制"
          : "Stop Data Logger Recording"
        : lang === "zh"
          ? "开始数据录制 (Data Logger)"
          : "Start Data Logger Recording",
      hint: "Logger",
      icon: Circle,
      run: () => toggleRecording(),
    },
    {
      id: "ack",
      label: lang === "zh" ? "确认全部越限报警" : "Acknowledge All Active Alarms",
      hint: "Alarms",
      icon: BellOff,
      run: () => ackAllAlarms(),
    },
    {
      id: "scan",
      label:
        lang === "zh"
          ? "发送 BACnet/IP Who-Is 局域网扫描"
          : "Run BACnet/IP LAN Who-Is Scan",
      hint: "BACnet",
      icon: Radar,
      run: () => scanBacnetLan(),
    },
    {
      id: "proto-opcua",
      label: lang === "zh" ? "切换协议为 OPC-UA" : "Switch Protocol to OPC-UA",
      hint: "Protocol",
      icon: Play,
      run: () => {
        if (!connected) {
          setProtocol("opc_ua");
          loadAddressSpace("opc_ua");
        }
      },
    },
    {
      id: "proto-bacnet",
      label:
        lang === "zh" ? "切换协议为 BACnet/IP" : "Switch Protocol to BACnet/IP",
      hint: "Protocol",
      icon: Play,
      run: () => {
        if (!connected) {
          setProtocol("bacnet_ip");
          loadAddressSpace("bacnet_ip");
        }
      },
    },
    {
      id: "proto-s7",
      label:
        lang === "zh" ? "切换协议为 Siemens S7" : "Switch Protocol to Siemens S7",
      hint: "Protocol",
      icon: Play,
      run: () => {
        if (!connected) {
          setProtocol("siemens_s7");
          loadAddressSpace("siemens_s7");
        }
      },
    },
  ];

  const filtered = actions.filter((a) =>
    `${a.label} ${a.hint}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-start justify-center pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder={t.palettePlaceholder}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-400 rounded">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-xs text-slate-500 text-center">
              {t.noMatchingCmds}
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-200 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-3.5 h-3.5 text-emerald-400" />
                    {item.label}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {item.hint}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
