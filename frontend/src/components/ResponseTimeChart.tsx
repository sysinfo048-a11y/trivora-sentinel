import React, { useMemo, useState } from "react";
import { Calendar, ChevronDown, Clock, Cpu, Layers, LineChart, Sparkles } from "lucide-react";
import type { ResponseSeriesPoint } from "../types";

interface Props {
  data: ResponseSeriesPoint[];
  liveStreaming?: boolean;
  onSelectAnomaly?: (point: ResponseSeriesPoint) => void;
}

interface Pt {
  x: number;
  y: number;
}

function toSmoothPath(pts: Pt[]): string {
  if (!pts.length) return "";
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const tension = 0.18;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export const ResponseTimeChart: React.FC<Props> = React.memo(
  ({ data, liveStreaming = true, onSelectAnomaly }) => {
    const [timeframe, setTimeframe] = useState<"Live" | "5m" | "All">("Live");
    const [showArea, setShowArea] = useState<boolean>(true);
    const [showAnomalies, setShowAnomalies] = useState<boolean>(true);
    const [showMemory, setShowMemory] = useState<boolean>(true);
    const [showCpu, setShowCpu] = useState<boolean>(true);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const visibleData = useMemo(() => {
      if (!data.length) return [];
      if (timeframe === "Live") return data.slice(-28);
      if (timeframe === "5m") return data.slice(-45);
      return data;
    }, [data, timeframe]);

    const activeIdx =
      hoveredIdx !== null
        ? Math.min(hoveredIdx, Math.max(0, visibleData.length - 1))
        : Math.max(0, visibleData.length - 1);
    const activePoint = visibleData[activeIdx];
    const lastIdx = Math.max(0, visibleData.length - 1);
    const lastPoint = visibleData[lastIdx];

    const { minVal, maxVal, ticks } = useMemo(() => {
      let hi = 250;
      const lo = 0;
      for (const p of visibleData) {
        hi = Math.max(hi, p.latencyMs);
      }
      const ceilMax = Math.max(250, Math.ceil(hi / 50) * 50);
      const step = ceilMax > 1000 ? Math.ceil(ceilMax / 4 / 100) * 100 : Math.ceil(ceilMax / 4 / 10) * 10;
      const t: number[] = [];
      for (let v = ceilMax; v >= lo; v -= Math.max(10, step)) {
        t.push(v);
      }
      if (t[t.length - 1] !== 0) t.push(0);
      return { minVal: lo, maxVal: ceilMax, ticks: t };
    }, [visibleData]);

    const width = 700;
    const height = 228;
    const padLeft = 48;
    const padRight = 36;
    const padTop = 16;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const getX = (idx: number) =>
      padLeft + (visibleData.length <= 1 ? plotW / 2 : (idx / (visibleData.length - 1)) * plotW);

    const getLatY = (val: number) =>
      padTop + plotH - ((Math.min(maxVal, Math.max(minVal, val)) - minVal) / Math.max(1, maxVal - minVal)) * plotH;

    const getPctY = (pct: number) =>
      padTop + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH;

    const { latencyPath, memoryPath, cpuPath, areaPath, cpuAreaPath } = useMemo(() => {
      if (!visibleData.length) {
        return { latencyPath: "", memoryPath: "", cpuPath: "", areaPath: "", cpuAreaPath: "" };
      }
      const latPts = visibleData.map((p, idx) => ({ x: getX(idx), y: getLatY(p.latencyMs) }));
      const memPts = visibleData.map((p, idx) => ({ x: getX(idx), y: getPctY(p.memoryPct) }));
      const cpuPts = visibleData.map((p, idx) => ({ x: getX(idx), y: getPctY(p.cpuPct ?? 0) }));
      const lPath = toSmoothPath(latPts);
      const mPath = toSmoothPath(memPts);
      const cPath = toSmoothPath(cpuPts);
      const baseLineY = (padTop + plotH).toFixed(1);
      const firstX = latPts[0].x.toFixed(1);
      const lastX = latPts[latPts.length - 1].x.toFixed(1);
      return {
        latencyPath: lPath,
        memoryPath: mPath,
        cpuPath: cPath,
        areaPath: lPath ? `${lPath} L${lastX},${baseLineY} L${firstX},${baseLineY} Z` : "",
        cpuAreaPath: cPath ? `${cPath} L${lastX},${baseLineY} L${firstX},${baseLineY} Z` : "",
      };
    }, [visibleData, maxVal, minVal]);

    const tooltipLeftPct = visibleData.length > 1 ? (activeIdx / (visibleData.length - 1)) * 100 : 50;
    const alignRight = tooltipLeftPct > 56;

    return (
      <div className="glass-card rounded-[12px] flex flex-col transition-colors">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[7px] bg-orange-400/20 border border-orange-300/45 flex items-center justify-center text-orange-200">
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[13.5px] font-semibold text-white">
                Live Website Speed, CPU &amp; Memory
              </span>
              <span className="hidden sm:inline text-[11px] text-slate-400 ml-2">
                Updated live every second
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                liveStreaming
                  ? "bg-emerald-500/18 border-emerald-400/45 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.22)]"
                  : "bg-slate-800/70 border-slate-700 text-slate-400"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  liveStreaming ? "bg-emerald-400 animate-ping" : "bg-zinc-500"
                }`}
              />
              <span>{liveStreaming ? "LIVE · 1s" : "PAUSED"}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setTimeframe((prev) => (prev === "Live" ? "5m" : prev === "5m" ? "All" : "Live"))
              }
              className="h-7 px-2.5 rounded-[7px] bg-white/10 hover:bg-white/20 border border-white/20 text-[11.5px] text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Calendar className="w-3 h-3 text-slate-200" />
              <span>{timeframe}</span>
              <ChevronDown className="w-3 h-3 text-slate-300" />
            </button>

            <div className="h-7 rounded-[7px] bg-white/10 border border-white/20 flex items-center overflow-hidden divide-x divide-white/20">
              <button
                type="button"
                onClick={() => setShowArea((v) => !v)}
                className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                  showArea ? "text-zinc-100 bg-[#22222C]" : "text-zinc-500 hover:text-zinc-300"
                }`}
                title="Toggle area glow"
              >
                <LineChart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCpu((v) => !v)}
                className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                  showCpu ? "text-emerald-400 bg-[#22222C]" : "text-zinc-500 hover:text-zinc-300"
                }`}
                title="Toggle CPU Load curve (%)"
              >
                <Cpu className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowMemory((v) => !v)}
                className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                  showMemory ? "text-[#38BDF8] bg-[#22222C]" : "text-zinc-500 hover:text-zinc-300"
                }`}
                title="Toggle Memory Pressure curve (%)"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowAnomalies((v) => !v)}
                className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                  showAnomalies ? "text-[#E85D2A] bg-[#22222C]" : "text-zinc-500 hover:text-zinc-300"
                }`}
                title="Toggle anomaly markers"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Legend with live values */}
        <div className="px-4 pt-3 pb-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-[11.5px] text-zinc-200">
              <span className="w-2.5 h-[3px] rounded-full bg-[#E85D2A] inline-block" />
              <span>Latency (ms)</span>
              {lastPoint && (
                <span className="font-mono text-[11px] text-[#F97316] font-semibold tabular-nums">
                  {lastPoint.latencyMs}ms
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowCpu((v) => !v)}
              className={`flex items-center gap-2 text-[11.5px] cursor-pointer transition-opacity ${
                showCpu ? "opacity-100" : "opacity-40"
              }`}
            >
              <span className="w-2.5 h-[3px] rounded-full bg-emerald-400 inline-block" />
              <span className="text-zinc-200">CPU Load (%)</span>
              {lastPoint && (
                <span className="font-mono text-[11px] text-emerald-400 font-semibold tabular-nums">
                  {lastPoint.cpuPct ?? 0}%
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowMemory((v) => !v)}
              className={`flex items-center gap-2 text-[11.5px] cursor-pointer transition-opacity ${
                showMemory ? "opacity-100" : "opacity-40"
              }`}
            >
              <span className="w-2.5 h-[3px] rounded-full bg-[#38BDF8] inline-block" />
              <span className="text-zinc-200">Memory (%)</span>
              {lastPoint && (
                <span className="font-mono text-[11px] text-[#38BDF8] font-semibold tabular-nums">
                  {lastPoint.memoryPct}%
                </span>
              )}
            </button>
          </div>
          <span className="text-[11px] text-slate-200 font-medium">Left: Page speed (ms) · Right: Server load (%)</span>
        </div>

        {/* SVG Canvas */}
        <div className="relative px-3 pb-3 pt-1 flex-1 min-h-[246px]">
          {visibleData.length === 0 ? (
            <div className="h-[234px] flex items-center justify-center text-[12px] text-zinc-500">
              Waiting for first live telemetry sample from Nuvé. Storefront...
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-[234px] overflow-visible select-none"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="sentinelAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E85D2A" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#E85D2A" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="sentinelCpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {ticks.map((t) => {
                const y = getLatY(t);
                return (
                  <g key={t}>
                    <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="rgba(255,255,255,0.10)" strokeWidth={1} />
                    <text x={padLeft - 8} y={y + 3.5} textAnchor="end" className="fill-slate-200 text-[10px] tabular-nums">
                      {t}ms
                    </text>
                  </g>
                );
              })}

              {/* Right Y-axis % reference markers */}
              {[100, 75, 50, 25, 0].map((pct) => {
                const y = getPctY(pct);
                return (
                  <text
                    key={`pct-${pct}`}
                    x={width - padRight + 7}
                    y={y + 3.5}
                    textAnchor="start"
                    className="fill-slate-200 text-[10px] font-medium tabular-nums"
                  >
                    {pct}%
                  </text>
                );
              })}

              {/* 75% Memory / 80% CPU threshold reference line */}
              <line
                x1={padLeft}
                y1={getPctY(75)}
                x2={width - padRight}
                y2={getPctY(75)}
                stroke="#F59E0B"
                strokeOpacity={0.22}
                strokeDasharray="4 4"
                strokeWidth={1}
              />

              {visibleData.map((p, idx) =>
                p.label ? (
                  <text
                    key={`${p.label}-${idx}`}
                    x={getX(idx)}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-[#6B6B78] text-[10px] tabular-nums"
                  >
                    {p.label}
                  </text>
                ) : null
              )}

              {showArea && areaPath && (
                <path d={areaPath} fill="url(#sentinelAreaGrad)" className="transition-all duration-300 ease-out" />
              )}

              {showArea && showCpu && cpuAreaPath && (
                <path d={cpuAreaPath} fill="url(#sentinelCpuGrad)" className="transition-all duration-300 ease-out" />
              )}

              {showMemory && memoryPath && (
                <path
                  d={memoryPath}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                />
              )}

              {showCpu && cpuPath && (
                <path
                  d={cpuPath}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                />
              )}

              {latencyPath && (
                <path
                  d={latencyPath}
                  fill="none"
                  stroke="#E85D2A"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                />
              )}

              {showAnomalies &&
                visibleData.map((p, idx) => {
                  if (!p.anomaly) return null;
                  return (
                    <g key={`anom-${idx}`} onClick={() => onSelectAnomaly?.(p)} className="cursor-pointer">
                      <circle cx={getX(idx)} cy={getLatY(p.latencyMs)} r={6.5} fill="#E85D2A" fillOpacity={0.22} />
                      <circle cx={getX(idx)} cy={getLatY(p.latencyMs)} r={2.8} fill="#F97316" stroke="#111116" strokeWidth={1.2} />
                    </g>
                  );
                })}

              {/* Pulsing live leading indicator at latest sample */}
              {liveStreaming && lastPoint && (
                <g>
                  <circle cx={getX(lastIdx)} cy={getLatY(lastPoint.latencyMs)} r={7} fill="#E85D2A" fillOpacity={0.22} className="animate-ping" />
                  <circle cx={getX(lastIdx)} cy={getLatY(lastPoint.latencyMs)} r={3.5} fill="#F97316" stroke="#111116" strokeWidth={1.5} />
                </g>
              )}

              {activePoint && (
                <g>
                  <line
                    x1={getX(activeIdx)}
                    y1={padTop}
                    x2={getX(activeIdx)}
                    y2={padTop + plotH}
                    stroke="#363646"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                  <circle cx={getX(activeIdx)} cy={getLatY(activePoint.latencyMs)} r={3.8} fill="#E85D2A" stroke="#111116" strokeWidth={1.5} />
                  {showCpu && (
                    <circle cx={getX(activeIdx)} cy={getPctY(activePoint.cpuPct ?? 0)} r={3.4} fill="#10B981" stroke="#111116" strokeWidth={1.5} />
                  )}
                  {showMemory && (
                    <circle cx={getX(activeIdx)} cy={getPctY(activePoint.memoryPct)} r={3.4} fill="#38BDF8" stroke="#111116" strokeWidth={1.5} />
                  )}
                </g>
              )}

              {visibleData.map((_, idx) => {
                const colW = plotW / Math.max(1, visibleData.length - 1);
                return (
                  <rect
                    key={`hover-${idx}`}
                    x={getX(idx) - colW / 2}
                    y={padTop}
                    width={colW}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    className="cursor-crosshair"
                  />
                );
              })}
            </svg>
          )}

          {activePoint && (
            <div
              className="pointer-events-none absolute top-4 z-10 w-[204px] rounded-[10px] bg-slate-900/65 backdrop-blur-xl border border-white/25 shadow-[0_12px_32px_rgba(0,0,0,0.45)] px-3 py-2.5 transition-all duration-150"
              style={{
                left: alignRight
                  ? `calc(${Math.min(80, Math.max(24, tooltipLeftPct))}% - 216px)`
                  : `calc(${Math.min(70, Math.max(12, tooltipLeftPct))}% + 14px)`,
              }}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-200 pb-1.5 mb-2 border-b border-[#252530]">
                <span>{activePoint.timestamp}</span>
                {activeIdx === lastIdx && liveStreaming && (
                  <span className="text-[9.5px] text-emerald-400 uppercase tracking-wider">Live</span>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="w-[3px] h-2.5 rounded-full bg-[#E85D2A]" />
                    <span>Latency</span>
                  </div>
                  <div className="font-semibold text-zinc-100 tabular-nums">
                    {activePoint.latencyMs} <span className="text-[10px] font-normal text-zinc-500">ms</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="w-[3px] h-2.5 rounded-full bg-emerald-400" />
                    <span>CPU</span>
                  </div>
                  <div className="font-semibold text-zinc-100 tabular-nums">
                    {activePoint.cpuPct ?? 0} <span className="text-[10px] font-normal text-zinc-500">%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="w-[3px] h-2.5 rounded-full bg-[#38BDF8]" />
                    <span>Memory</span>
                  </div>
                  <div className="font-semibold text-zinc-100 tabular-nums">
                    {activePoint.memoryPct} <span className="text-[10px] font-normal text-zinc-500">%</span>
                  </div>
                </div>
              </div>
              {activePoint.anomaly && activePoint.anomalyReason && (
                <div className="mt-2 pt-1.5 border-t border-[#262632] text-[10px] text-[#F97316]">
                  ⚡ {activePoint.anomalyReason}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
