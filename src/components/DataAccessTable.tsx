import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Download,
  Trash2,
  Upload,
} from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";

export const DataAccessTable: React.FC = () => {
  const {
    watchedNodeIds,
    liveValues,
    selectedNodeId,
    alarms,
    alarmRules,
    lang,
    setSelectedNodeId,
    toggleWatchNode,
    setWatchedNodes,
    setAlarmRule,
    ackAlarm,
    ackAllAlarms,
    clearAlarms,
    pushLog,
  } = useFieldStore();
  const t = I18N[lang];
  const [subTab, setSubTab] = useState<"data" | "alarms">("data");
  const [ruleNodeId, setRuleNodeId] = useState("ns=2;s=Line1.Oven.Temperature");
  const [highStr, setHighStr] = useState("188.5");
  const [lowStr, setLowStr] = useState("175.0");
  const tagFileRef = useRef<HTMLInputElement>(null);

  const unackedCount = alarms.filter((a) => !a.acknowledged).length;

  const fmtTime = (ms?: number) => {
    if (!ms) return "--:--:--.---";
    const d = new Date(ms);
    return `${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, "0")}`;
  };

  const handleExportTagsCsv = () => {
    const header = "node_id,display_name,high_limit,low_limit\n";
    const rows = watchedNodeIds
      .map((id) => {
        const u = liveValues[id];
        const r = alarmRules[id];
        return `${id},${u?.display_name ?? ""},${r?.highLimit ?? ""},${r?.lowLimit ?? ""}`;
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fieldlens-taglist-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTagsCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const importedIds: string[] = [];
      for (let i = 0; i < lines.length; i++) {
        if (i === 0 && lines[i].toLowerCase().startsWith("node_id")) continue;
        const [nodeId, , hi, lo] = lines[i].split(",").map((s) => s.trim());
        if (!nodeId) continue;
        importedIds.push(nodeId);
        const hiNum = hi ? Number(hi) : undefined;
        const loNum = lo ? Number(lo) : undefined;
        if (hiNum !== undefined || loNum !== undefined) {
          setAlarmRule({
            nodeId,
            highLimit: Number.isFinite(hiNum) ? hiNum : undefined,
            lowLimit: Number.isFinite(loNum) ? loNum : undefined,
            enabled: true,
          });
        }
      }
      if (importedIds.length > 0) {
        setWatchedNodes(Array.from(new Set([...watchedNodeIds, ...importedIds])));
        pushLog("ok", `Imported ${importedIds.length} tags from CSV.`);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportAlarmsCsv = () => {
    const header = "id,timestamp_ms,node_id,display_name,type,value,limit,acknowledged\n";
    const rows = alarms
      .map(
        (a) =>
          `${a.id},${a.timestamp_ms},${a.node_id},${a.display_name},${a.threshold_type},${a.value.toFixed(3)},${a.limit},${a.acknowledged}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fieldlens-alarms-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveRule = () => {
    if (!ruleNodeId.trim()) return;
    const hi = highStr.trim() ? Number(highStr) : undefined;
    const lo = lowStr.trim() ? Number(lowStr) : undefined;
    setAlarmRule({
      nodeId: ruleNodeId.trim(),
      highLimit: hi !== undefined && !Number.isNaN(hi) ? hi : undefined,
      lowLimit: lo !== undefined && !Number.isNaN(lo) ? lo : undefined,
      enabled: true,
    });
    pushLog("ok", `Saved alarm rule for ${ruleNodeId.trim()}`);
  };

  return (
    <section className="flex-1 flex flex-col min-h-0 bg-slate-950">
      {/* Sub-tabs + Tag List CSV I/O */}
      <div className="h-9 px-3 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubTab("data")}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              subTab === "data"
                ? "bg-slate-800 text-emerald-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.dataAccessTitle} ({watchedNodeIds.length})
          </button>
          <button
            onClick={() => setSubTab("alarms")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
              subTab === "alarms"
                ? "bg-slate-800 text-rose-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            {t.alarmsTab}
            {unackedCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-mono">
                {unackedCount}
              </span>
            )}
          </button>
        </div>

        {subTab === "data" ? (
          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              onClick={() => tagFileRef.current?.click()}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300"
            >
              <Upload className="w-3 h-3" /> {t.importTags}
            </button>
            <button
              onClick={handleExportTagsCsv}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300"
            >
              <Download className="w-3 h-3" /> {t.exportTags}
            </button>
            <input
              ref={tagFileRef}
              type="file"
              accept=".csv"
              onChange={handleImportTagsCsv}
              className="hidden"
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              onClick={ackAllAlarms}
              className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300"
            >
              {t.ackAll}
            </button>
            <button
              onClick={handleExportAlarmsCsv}
              className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300"
            >
              {t.exportAlarms}
            </button>
            <button
              onClick={clearAlarms}
              className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-400"
            >
              {t.clearAlarms}
            </button>
          </div>
        )}
      </div>

      {subTab === "data" ? (
        <>
          <div className="grid grid-cols-[1.4fr_1fr_72px_120px_145px_95px_44px] gap-2 px-3 py-1.5 bg-slate-900/40 border-b border-slate-800 text-[10px] font-mono uppercase text-slate-500 shrink-0">
            <span>{t.colNodeId}</span>
            <span>{t.colName}</span>
            <span>{t.colType}</span>
            <span>{t.colValue}</span>
            <span>{t.colStatus}</span>
            <span>{t.colTime}</span>
            <span className="text-right">{t.colAction}</span>
          </div>

          <div className="flex-1 overflow-y-auto font-mono text-xs divide-y divide-slate-900">
            {watchedNodeIds.length === 0 ? (
              <div className="p-8 text-center text-slate-500 font-sans">
                {t.emptyWatch}
              </div>
            ) : (
              watchedNodeIds.map((id) => {
                const u = liveValues[id];
                const rule = alarmRules[id];
                const breaching =
                  rule?.enabled &&
                  u !== undefined &&
                  ((rule.highLimit !== undefined && u.value > rule.highLimit) ||
                    (rule.lowLimit !== undefined && u.value < rule.lowLimit));
                const isSelected = selectedNodeId === id;
                return (
                  <div
                    key={id}
                    onClick={() => setSelectedNodeId(id)}
                    className={`grid grid-cols-[1.4fr_1fr_72px_120px_145px_95px_44px] gap-2 px-3 py-2 items-center cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-emerald-500/15 text-emerald-100"
                        : breaching
                          ? "bg-rose-950/40 hover:bg-rose-950/60 text-rose-200"
                          : "hover:bg-slate-900/70 text-slate-300"
                    }`}
                  >
                    <span className="truncate text-[11px] text-slate-400">
                      {id}
                    </span>
                    <span className="truncate text-slate-200 font-sans font-medium">
                      {u?.display_name ?? id.split(/[./]/).pop()}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {u?.data_type ?? "Double"}
                    </span>
                    <span
                      className={`font-semibold ${breaching ? "text-rose-400" : "text-emerald-300"}`}
                    >
                      {u?.display_value ?? "--"}
                    </span>
                    <span className="flex items-center gap-1 text-[11px]">
                      {breaching ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span className="text-rose-300 truncate">ALARM</span>
                        </>
                      ) : u?.quality === "uncertain" ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="text-amber-300 truncate">
                            {u.status_code}
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-emerald-400/90 truncate">
                            {u?.status_code ?? "0x00000000 Good"}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {fmtTime(u?.timestamp_ms)}
                    </span>
                    <div className="flex justify-end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchNode(id);
                        }}
                        className="p-1 rounded hover:bg-slate-800 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto font-mono text-xs divide-y divide-slate-900">
            {alarms.length === 0 ? (
              <div className="p-6 text-center text-slate-500 font-sans">
                {t.noAlarms}
              </div>
            ) : (
              alarms.map((a) => (
                <div
                  key={a.id}
                  className={`px-3 py-2 flex items-center justify-between gap-2 ${
                    a.acknowledged
                      ? "bg-slate-950 text-slate-400"
                      : "bg-rose-950/35 text-rose-200"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-slate-500">
                      {fmtTime(a.timestamp_ms)}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        a.threshold_type === "HIGH"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {a.threshold_type}
                    </span>
                    <span className="truncate font-sans font-medium">
                      {a.display_name}
                    </span>
                    <span className="text-rose-300">
                      {a.value.toFixed(2)} (limit {a.limit})
                    </span>
                  </div>
                  {a.acknowledged ? (
                    <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                      <Check className="w-3 h-3" /> {t.acked}
                    </span>
                  ) : (
                    <button
                      onClick={() => ackAlarm(a.id)}
                      className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px]"
                    >
                      {t.ackBtn}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Inline Threshold Rule Editor */}
          <div className="p-2 bg-slate-900/80 border-t border-slate-800 flex items-center gap-2 text-xs shrink-0">
            <span className="text-[10px] font-mono uppercase text-slate-400 shrink-0">
              {t.alarmThresholdTitle}:
            </span>
            <select
              value={ruleNodeId}
              onChange={(e) => setRuleNodeId(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px] text-slate-200 flex-1 min-w-0"
            >
              {watchedNodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
            <input
              value={highStr}
              onChange={(e) => setHighStr(e.target.value)}
              placeholder={t.highLimit}
              className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px] text-slate-100"
            />
            <input
              value={lowStr}
              onChange={(e) => setLowStr(e.target.value)}
              placeholder={t.lowLimit}
              className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px] text-slate-100"
            />
            <button
              onClick={handleSaveRule}
              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-[11px] shrink-0"
            >
              {t.saveRule}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
