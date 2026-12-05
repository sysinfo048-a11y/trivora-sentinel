import React, { useMemo, useState } from "react";
import { Calendar, ChevronDown, Clock, Layers, LineChart, Sparkles } from "lucide-react";
import type { ResponseSeriesPoint } from "../types";

interface Props {
  data: ResponseSeriesPoint[];
  onSelectAnomaly?: (point: ResponseSeriesPoint) => void;
}

export const ResponseTimeChart: React.FC<Props> = ({ data, onSelectAnomaly }) => {
  const [timeframe, setTimeframe] = useState<"Live" | "5m" | "All">("Live");
  const [showArea, setShowArea] = useState<boolean>(true);
  const [showAnomalies, setShowAnomalies] = useState<boolean>(true);
  const [showMemory, setShowMemory] = useState<boolean>(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleData = useMemo(() => {
    if (!data.length) return [];
    if (timeframe === "Live") return data.slice(-24);
    if (timeframe === "5m") return data.slice(-30);
    return data;
  }, [data, timeframe]);

  const activeIdx =
    hoveredIdx !== null
      ? Math.min(hoveredIdx, Math.max(0, visibleData.length - 1))
      : Math.max(0, visibleData.length - 1);
  const activePoint = visibleData[activeIdx];

  const { minVal, maxVal, ticks } = useMemo(() => {
    let hi = 240;
    const lo = 0;
    for (const p of visibleData) {
      hi = Math.max(hi, p.latencyMs, p.memoryPct * 2.5);
    }
    const ceilMax = Math.max(240, Math.ceil(hi / 50) * 50);
    const step = ceilMax > 1000 ? Math.ceil(ceilMax / 5 / 100) * 100 : Math.ceil(ceilMax / 5 / 10) * 10;
    const t: number[] = [];
    for (let v = ceilMax; v >= lo; v -= step) {
      t.push(v);
    }
    if (t[t.length - 1] !== 0) t.push(0);
    return { minVal: lo, maxVal: ceilMax, ticks: t };
  }, [visibleData]);

  const width = 680;
  const height = 220;
  const padLeft = 48;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (visibleData.length <= 1 ? plotW / 2 : (idx / (visibleData.length - 1)) * plotW);

  const getY = (val: number) =>
    padTop + plotH - ((val - minVal) / Math.max(1, maxVal - minVal)) * plotH;

  const getMemY = (pct: number) =>
    padTop + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH;

  const latencyPath = visibleData
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${getX(idx).toFixed(1)},${getY(p.latencyMs).toFixed(1)}`)
    .join(" ");

  const memoryPath = visibleData
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${getX(idx).toFixed(1)},${getMemY(p.memoryPct).toFixed(1)}`)
    .join(" ");

  const areaPath = visibleData.length
    ? `${latencyPath} L${getX(visibleData.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} L${getX(0).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
    : "";

  const tooltipLeftPct = visibleData.length > 1 ? (activeIdx / (visibleData.length - 1)) * 100 : 50;
  const alignRight = tooltipLeftPct > 58;

  return (
    <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1C1C22] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-[6px] bg-[#17171C] border border-[#25252D] flex items-center justify-center text-zinc-400">
            <Clock className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13px] font-medium text-zinc-100">Response Time &amp; Heap Pressure</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setTimeframe((prev) => (prev === "Live" ? "5m" : prev === "5m" ? "All" : "Live"))
            }
            className="h-7 px-2.5 rounded-[6px] bg-[#16161B] hover:bg-[#1C1C22] border border-[#24242C] text-[11.5px] text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Calendar className="w-3 h-3 text-zinc-400" />
            <span>{timeframe}</span>
            <ChevronDown className="w-3 h-3 text-zinc-500" />
          </button>

          <div className="h-7 rounded-[6px] bg-[#16161B] border border-[#24242C] flex items-center overflow-hidden divide-x divide-[#24242C]">
            <button
              type="button"
              onClick={() => setShowArea((v) => !v)}
              className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                showArea ? "text-zinc-100 bg-[#1F1F26]" : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Toggle area glow"
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowAnomalies((v) => !v)}
              className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                showAnomalies ? "text-[#E85D2A] bg-[#1F1F26]" : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Toggle anomaly markers"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowMemory((v) => !v)}
              className={`px-2 h-full flex items-center justify-center transition-colors cursor-pointer ${
                showMemory ? "text-[#38BDF8] bg-[#1F1F26]" : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Toggle memory pressure line"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 pt-3 pb-1 flex flex-wrap items-center gap-5">
        <div className="flex items-center gap-2 text-[11.5px] text-zinc-300">
          <span className="w-[2.5px] h-3 rounded-full bg-[#E85D2A] inline-block" />
          <span>Nuvé. Latency (ms)</span>
        </div>
        <button
          type="button"
          onClick={() => setShowMemory((v) => !v)}
          className={`flex items-center gap-2 text-[11.5px] cursor-pointer transition-opacity ${
            showMemory ? "opacity-100" : "opacity-40"
          }`}
        >
          <span className="w-[2.5px] h-3 rounded-full bg-[#38BDF8] inline-block" />
          <span className="text-zinc-300">Memory Pressure (%)</span>
        </button>
      </div>

      {/* SVG Canvas */}
      <div className="relative px-3 pb-3 pt-1 flex-1 min-h-[240px]">
        {visibleData.length === 0 ? (
          <div className="h-[230px] flex items-center justify-center text-[12px] text-zinc-500">
            Waiting for first live telemetry sample from Nuvé. Storefront...
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-[230px] overflow-visible select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="sentinelAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E85D2A" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#E85D2A" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {ticks.map((t) => {
              const y = getY(t);
              return (
                <g key={t}>
                  <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#1B1B21" strokeWidth={1} />
                  <text x={padLeft - 8} y={y + 3.5} textAnchor="end" className="fill-[#62626E] text-[10px] tabular-nums">
                    {t}ms
                  </text>
                </g>
              );
            })}

            {visibleData.map((p, idx) =>
              p.label ? (
                <text key={`${p.label}-${idx}`} x={getX(idx)} y={height - 6} textAnchor="middle" className="fill-[#62626E] text-[10px]">
                  {p.label}
                </text>
              ) : null
            )}

            {showArea && areaPath && <path d={areaPath} fill="url(#sentinelAreaGrad)" />}

            {showMemory && memoryPath && (
              <path d={memoryPath} fill="none" stroke="#38BDF8" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
            )}

            {latencyPath && (
              <path d={latencyPath} fill="none" stroke="#E85D2A" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" />
            )}

            {showAnomalies &&
              visibleData.map((p, idx) => {
                if (!p.anomaly) return null;
                return (
                  <g key={`anom-${idx}`} onClick={() => onSelectAnomaly?.(p)} className="cursor-pointer">
                    <circle cx={getX(idx)} cy={getY(p.latencyMs)} r={6} fill="#E85D2A" fillOpacity={0.22} />
                    <circle cx={getX(idx)} cy={getY(p.latencyMs)} r={2.8} fill="#F97316" stroke="#111114" strokeWidth={1} />
                  </g>
                );
              })}

            {activePoint && (
              <g>
                <line
                  x1={getX(activeIdx)}
                  y1={padTop}
                  x2={getX(activeIdx)}
                  y2={padTop + plotH}
                  stroke="#32323D"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <circle cx={getX(activeIdx)} cy={getY(activePoint.latencyMs)} r={3.5} fill="#E85D2A" stroke="#111114" strokeWidth={1.5} />
                {showMemory && (
                  <circle cx={getX(activeIdx)} cy={getMemY(activePoint.memoryPct)} r={3.2} fill="#38BDF8" stroke="#111114" strokeWidth={1.5} />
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
            className="pointer-events-none absolute top-4 z-10 w-[198px] rounded-[8px] bg-[#18181D]/95 backdrop-blur-md border border-[#2B2B33] shadow-[0_12px_32px_rgba(0,0,0,0.65)] px-3 py-2.5 transition-all duration-100"
            style={{
              left: alignRight
                ? `calc(${Math.min(82, Math.max(24, tooltipLeftPct))}% - 210px)`
                : `calc(${Math.min(72, Math.max(12, tooltipLeftPct))}% + 14px)`,
            }}
          >
            <div className="text-[11px] font-medium text-zinc-200 pb-2 mb-2 border-b border-[#25252D]">
              {activePoint.timestamp}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2 text-zinc-400">
                  <span className="w-[2.5px] h-2.5 rounded-full bg-[#E85D2A]" />
                  <span>Latency</span>
                </div>
                <div className="font-medium text-zinc-100 tabular-nums">
                  {activePoint.latencyMs} <span className="text-[10px] font-normal text-zinc-500">ms</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2 text-zinc-400">
                  <span className="w-[2.5px] h-2.5 rounded-full bg-[#38BDF8]" />
                  <span>Memory</span>
                </div>
                <div className="font-medium text-zinc-100 tabular-nums">
                  {activePoint.memoryPct} <span className="text-[10px] font-normal text-zinc-500">%</span>
                </div>
              </div>
            </div>
            {activePoint.anomaly && activePoint.anomalyReason && (
              <div className="mt-2 pt-1.5 border-t border-[#26262E] text-[10px] text-[#F97316]">
                ⚡ {activePoint.anomalyReason}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
