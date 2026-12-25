import React from "react";
import { CheckCircle2, AlertTriangle, Trash2 } from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";

export const DataAccessTable: React.FC = () => {
  const {
    watchedNodeIds,
    liveValues,
    selectedNodeId,
    lang,
    setSelectedNodeId,
    toggleWatchNode,
  } = useFieldStore();
  const t = I18N[lang];

  const fmtTime = (ms?: number) => {
    if (!ms) return "--:--:--.---";
    const d = new Date(ms);
    return `${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, "0")}`;
  };

  return (
    <section className="flex-1 flex flex-col min-h-0 bg-slate-950">
      <div className="h-9 px-3 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between text-xs shrink-0">
        <span className="font-medium text-slate-200">{t.dataAccessTitle}</span>
        <span className="font-mono text-[11px] text-emerald-400">
          {watchedNodeIds.length} {t.subscribedUnit}
        </span>
      </div>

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
            const isSelected = selectedNodeId === id;
            return (
              <div
                key={id}
                onClick={() => setSelectedNodeId(id)}
                className={`grid grid-cols-[1.4fr_1fr_72px_120px_145px_95px_44px] gap-2 px-3 py-2 items-center cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-emerald-500/15 text-emerald-100"
                    : "hover:bg-slate-900/70 text-slate-300"
                }`}
              >
                <span className="truncate text-[11px] text-slate-400">{id}</span>
                <span className="truncate text-slate-200 font-sans font-medium">
                  {u?.display_name ?? id.split(/[./]/).pop()}
                </span>
                <span className="text-[11px] text-slate-400">
                  {u?.data_type ?? "Double"}
                </span>
                <span className="text-emerald-300 font-semibold">
                  {u?.display_value ?? "--"}
                </span>
                <span className="flex items-center gap-1 text-[11px]">
                  {u?.quality === "uncertain" ? (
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
    </section>
  );
};
