import React, { useMemo, useState } from "react";
import { Play, Send, SlidersHorizontal } from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";
import { callNodeMethod, writeNodeValue } from "../lib/fieldBridge";
import type { AddressNode } from "../types/field";

function findNode(nodes: AddressNode[], id: string | null): AddressNode | null {
  if (!id) return null;
  for (const n of nodes) {
    if (n.node_id === id) return n;
    const found = findNode(n.children, id);
    if (found) return found;
  }
  return null;
}

export const AttributesPanel: React.FC = () => {
  const { addressSpace, selectedNodeId, liveValues, logs, lang } =
    useFieldStore();
  const t = I18N[lang];
  const [writeInput, setWriteInput] = useState("200");

  const node = useMemo(
    () => findNode(addressSpace, selectedNodeId),
    [addressSpace, selectedNodeId]
  );
  const live = selectedNodeId ? liveValues[selectedNodeId] : undefined;

  const handleWrite = () => {
    if (!node) return;
    const num = Number(writeInput);
    if (Number.isNaN(num)) return;
    writeNodeValue(node.node_id, num);
  };

  return (
    <aside className="w-[330px] bg-slate-900/50 border-l border-slate-800 flex flex-col shrink-0">
      <div className="h-9 px-3 bg-slate-900 border-b border-slate-800 flex items-center gap-2 text-xs shrink-0">
        <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
        <span className="font-medium text-slate-200">{t.attributesTitle}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 text-xs">
        {!node ? (
          <div className="text-slate-500 text-center py-8">
            {t.selectNodeHint}
          </div>
        ) : (
          <>
            <div className="bg-slate-950 border border-slate-800 rounded-lg divide-y divide-slate-800/80">
              {[
                ["NodeId", node.node_id],
                ["DisplayName", node.display_name],
                ["NodeClass", node.node_class.toUpperCase()],
                ["DataType", node.data_type],
                ["AccessLevel", node.writable ? "Read / Write" : "ReadOnly"],
                ["Value", live?.display_value ?? node.display_value],
                ["StatusCode", live?.status_code ?? node.status_code],
                ["Description", node.description],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="px-2.5 py-1.5 flex items-start justify-between gap-2"
                >
                  <span className="text-slate-500 shrink-0">{k}</span>
                  <span className="font-mono text-[11px] text-slate-200 text-right break-all">
                    {v}
                  </span>
                </div>
              ))}
            </div>

            {node.writable && (
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-col gap-2">
                <span className="text-[10px] font-mono uppercase text-slate-400">
                  {t.writeSetpoint}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    value={writeInput}
                    onChange={(e) => setWriteInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleWrite()}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono text-xs text-slate-100"
                  />
                  <button
                    onClick={handleWrite}
                    className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" /> {t.writeBtn}
                  </button>
                </div>
              </div>
            )}

            {node.node_class === "method" && (
              <div className="bg-slate-950 border border-purple-500/30 rounded-lg p-2.5 flex flex-col gap-2">
                <span className="text-[10px] font-mono uppercase text-purple-300">
                  {t.callMethod}
                </span>
                <button
                  onClick={() => callNodeMethod(node.node_id)}
                  className="w-full py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t.invokeBtn}
                </button>
              </div>
            )}
          </>
        )}

        {/* Session & RPC Event Log */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg flex flex-col overflow-hidden flex-1 min-h-[160px]">
          <div className="px-2.5 py-1.5 bg-slate-900/80 border-b border-slate-800 text-[10px] font-mono uppercase text-slate-400">
            {t.eventLogTitle}
          </div>
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[10px] flex flex-col gap-1">
            {logs.map((entry) => (
              <div key={entry.id} className="leading-snug">
                <span className="text-slate-500">[{entry.time}] </span>
                <span
                  className={
                    entry.level === "error"
                      ? "text-rose-400"
                      : entry.level === "ok"
                        ? "text-emerald-400"
                        : "text-slate-300"
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
