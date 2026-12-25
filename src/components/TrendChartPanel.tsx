import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Camera,
  Circle,
  Download,
  FileSpreadsheet,
  Pause,
  Play,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useFieldStore } from "../store/useFieldStore";
import { I18N } from "../lib/i18n";
import type { TrendPoint } from "../types/field";

const PALETTE = ["#34d399", "#38bdf8", "#fbbf24", "#a78bfa", "#fb7185", "#2dd4bf"];

export const TrendChartPanel: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const replayFileRef = useRef<HTMLInputElement>(null);
  const {
    watchedNodeIds,
    trendPaused,
    recording,
    recordedPoints,
    replayMode,
    lang,
    toggleTrendPaused,
    toggleRecording,
    loadReplayPoints,
    exitReplayMode,
  } = useFieldStore();
  const t = I18N[lang];
  const [zoom, setZoom] = useState(1);
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(120, Math.floor(rect.width));
        const height = Math.max(90, Math.floor(rect.height));

        if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
          canvas.width = width * dpr;
          canvas.height = height * dpr;
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "#020617";
          ctx.fillRect(0, 0, width, height);

          ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
          ctx.lineWidth = 1;
          for (let i = 1; i < 10; i++) {
            const x = (width / 10) * i;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }
          for (let j = 1; j < 5; j++) {
            const y = (height / 5) * j;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
          }

          const state = useFieldStore.getState();
          const allPts = state.trendHistory;
          const watched = state.watchedNodeIds;

          if (allPts.length > 1 && watched.length > 0) {
            const winSize = Math.max(
              10,
              Math.floor(allPts.length / Math.max(1, zoomRef.current))
            );
            const pts = allPts.slice(allPts.length - winSize);
            const stepX = width / Math.max(1, pts.length - 1);
            const padY = 16;
            const usableH = height - padY * 2;

            // Per-series auto-range normalization so different units overlay cleanly
            const ranges: Record<string, { min: number; max: number }> = {};
            for (const id of watched) {
              let min = Infinity;
              let max = -Infinity;
              for (const p of pts) {
                const v = p.values[id];
                if (v !== undefined) {
                  if (v < min) min = v;
                  if (v > max) max = v;
                }
              }
              if (!Number.isFinite(min)) {
                min = 0;
                max = 1;
              } else if (Math.abs(max - min) < 1e-4) {
                min -= 1;
                max += 1;
              }
              ranges[id] = { min, max };
            }

            watched.forEach((id, idx) => {
              const color = PALETTE[idx % PALETTE.length];
              const { min, max } = ranges[id];
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              let started = false;
              for (let i = 0; i < pts.length; i++) {
                const v = pts[i].values[id];
                if (v === undefined) continue;
                const norm = (v - min) / (max - min);
                const x = i * stepX;
                const y = height - padY - norm * usableH;
                if (!started) {
                  ctx.moveTo(x, y);
                  started = true;
                } else {
                  ctx.lineTo(x, y);
                }
              }
              ctx.stroke();
            });

            // Crosshair tooltip
            const hover = hoverRef.current;
            if (hover) {
              const idx = Math.max(
                0,
                Math.min(pts.length - 1, Math.round(hover.x / stepX))
              );
              const snapX = idx * stepX;
              const sample = pts[idx];

              ctx.save();
              ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(snapX, 0);
              ctx.lineTo(snapX, height);
              ctx.stroke();
              ctx.setLineDash([]);

              const lines = watched.map((id, cIdx) => {
                const live = state.liveValues[id];
                const val = sample.values[id];
                return {
                  color: PALETTE[cIdx % PALETTE.length],
                  text: `${live?.display_name ?? id}: ${val !== undefined ? val.toFixed(2) : "--"} ${live?.unit ?? ""}`,
                };
              });

              const boxW = 200;
              const boxH = 14 + lines.length * 16;
              const boxX =
                snapX + 12 + boxW > width ? snapX - boxW - 12 : snapX + 12;
              ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
              ctx.strokeStyle = "rgba(51, 65, 85, 0.9)";
              ctx.fillRect(boxX, 10, boxW, boxH);
              ctx.strokeRect(boxX, 10, boxW, boxH);

              ctx.font = "11px monospace";
              ctx.textAlign = "left";
              lines.forEach((l, i) => {
                ctx.fillStyle = l.color;
                ctx.fillText(l.text, boxX + 8, 28 + i * 16);
              });
              ctx.restore();
            }
          } else {
            ctx.fillStyle = "#475569";
            ctx.font = "12px monospace";
            ctx.textAlign = "center";
            ctx.fillText(t.noTrendHint, width / 2, height / 2);
          }
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [t.noTrendHint]);

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `fieldlens-trend-${Date.now()}.png`;
    a.click();
  };

  const handleExportCsv = () => {
    const st = useFieldStore.getState();
    const cols = st.watchedNodeIds;
    const header = ["timestamp_ms", ...cols].join(",") + "\n";
    const body = st.trendHistory
      .map((p) =>
        [p.timestamp_ms, ...cols.map((id) => (p.values[id] ?? "").toString())].join(",")
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fieldlens-trend-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportRecording = () => {
    const pts = useFieldStore.getState().recordedPoints;
    const jsonl = pts.map((p) => JSON.stringify(p)).join("\n");
    const blob = new Blob([jsonl], { type: "application/x-ndjson" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fieldlens-recording-${Date.now()}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportReplay = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const lines = String(reader.result)
          .split(/\r?\n/)
          .filter(Boolean);
        const pts = lines.map((l) => JSON.parse(l) as TrendPoint);
        if (pts.length > 0) {
          loadReplayPoints(pts);
          useFieldStore
            .getState()
            .pushLog("ok", `Loaded ${pts.length} recorded points for offline replay.`);
        }
      } catch {
        useFieldStore.getState().pushLog("error", "Invalid JSONL recording file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <section className="h-[250px] bg-slate-950 border-b border-slate-800 flex flex-col shrink-0">
      <div className="h-8 px-3 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 overflow-hidden">
          <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-medium text-slate-200 shrink-0">
            {t.trendChart}
          </span>
          <div className="flex items-center gap-1.5 ml-2 overflow-x-auto">
            {watchedNodeIds.map((id, idx) => {
              const live = useFieldStore.getState().liveValues[id];
              const color = PALETTE[idx % PALETTE.length];
              return (
                <span
                  key={id}
                  className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-[10px] flex items-center gap-1 shrink-0"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-slate-300">
                    {live?.display_name ?? id.split(".").pop()}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setZoom((z) => Math.max(1, +(z / 1.5).toFixed(2)))}
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <span className="font-mono text-[10px] text-emerald-300 w-9 text-center">
            {zoom.toFixed(1)}x
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(8, +(z * 1.5).toFixed(2)))}
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          {zoom > 1 && (
            <button
              onClick={() => setZoom(1)}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          <button
            onClick={toggleRecording}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
              recording
                ? "bg-rose-500/20 border-rose-500/50 text-rose-300"
                : "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300"
            }`}
          >
            <Circle
              className={`w-2.5 h-2.5 ${recording ? "fill-rose-400 text-rose-400 animate-pulse" : "text-rose-400"}`}
            />
            {recording ? `${t.recordStop} (${recordedPoints.length})` : t.recordStart}
          </button>
          {recordedPoints.length > 0 && !recording && (
            <button
              onClick={handleExportRecording}
              title={t.exportRecording}
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300"
            >
              <Download className="w-3 h-3" />
            </button>
          )}
          <button
            onClick={() => (replayMode ? exitReplayMode() : replayFileRef.current?.click())}
            title={replayMode ? t.exitReplay : t.loadReplay}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border ${
              replayMode
                ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                : "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300"
            }`}
          >
            <Upload className="w-2.5 h-2.5" />
            {replayMode ? t.exitReplay : t.loadReplay}
          </button>
          <input
            ref={replayFileRef}
            type="file"
            accept=".jsonl,.json"
            onChange={handleImportReplay}
            className="hidden"
          />
          <button
            onClick={handleExportPng}
            title="Export PNG"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 ml-1"
          >
            <Camera className="w-3 h-3" />
          </button>
          <button
            onClick={handleExportCsv}
            title="Export CSV"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
          >
            <FileSpreadsheet className="w-3 h-3" />
          </button>
          <button
            onClick={toggleTrendPaused}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] ml-1"
          >
            {trendPaused ? (
              <>
                <Play className="w-3 h-3" /> {t.resume}
              </>
            ) : (
              <>
                <Pause className="w-3 h-3" /> {t.freeze}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onWheel={(e) => {
            e.preventDefault();
            const f = e.deltaY < 0 ? 1.25 : 0.8;
            setZoom((z) => Math.max(1, Math.min(8, +(z * f).toFixed(2))));
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            hoverRef.current = {
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            };
          }}
          onMouseLeave={() => {
            hoverRef.current = null;
          }}
          className="w-full h-full block cursor-crosshair"
        />
      </div>
    </section>
  );
};
