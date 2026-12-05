import React from "react";
import { Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { MinorAnomaly, ResourceUsage } from "../types";

interface Props {
  usage: ResourceUsage;
  anomalies: MinorAnomaly[];
  onInspectAnomaly: (serviceId: string) => void;
}

const SEGMENTS = 32;

const SegmentedBar: React.FC<{ label: string; value: number; unit?: string; warnAt?: number; critAt?: number }> = React.memo(
  ({ label, value, unit = "%", warnAt = 72, critAt = 88 }) => {
    const clamped = Math.min(100, Math.max(0, value));
    const filledCount = Math.round((clamped / 100) * SEGMENTS);
    const toneColor =
      clamped >= critAt ? "text-red-400" : clamped >= warnAt ? "text-amber-300" : "text-[#E85D2A]";

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-slate-100 font-semibold">{label}</span>
          <span className={`font-bold tabular-nums ${toneColor}`}>
            {value}
            {unit}
          </span>
        </div>
        <div className="flex items-center gap-[2.5px]">
          {Array.from({ length: SEGMENTS }).map((_, i) => {
            const isFilled = i < filledCount;
            const isCrit = isFilled && i >= Math.floor(SEGMENTS * (critAt / 100));
            const isWarn = isFilled && !isCrit && i >= Math.floor(SEGMENTS * (warnAt / 100));
            return (
              <div
                key={i}
                className="h-[13px] flex-1 rounded-[1.5px] transition-all duration-300"
                style={{
                  backgroundColor: isFilled
                    ? isCrit
                      ? "#EF4444"
                      : isWarn
                      ? "#F59E0B"
                      : "#E85D2A"
                    : "rgba(255,255,255,0.14)",
                  opacity: isFilled ? 0.94 : 0.85,
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }
);

export const ResourceUsagePanel: React.FC<Props> = React.memo(
  ({ usage, anomalies, onInspectAnomaly }) => {
    const netPct = Math.min(100, Math.round((usage.networkTx / 50) * 100));

    return (
      <div className="glass-card rounded-[12px] flex flex-col justify-between transition-colors h-full">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[7px] bg-sky-400/20 border border-sky-300/45 flex items-center justify-center text-sky-200">
              <Activity className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[13.5px] font-semibold text-white">
                Server Health Meters
              </span>
              <span className="text-emerald-300 text-[11px] font-medium ml-1.5">(Live)</span>
            </div>
          </div>
          <span className="text-[10.5px] px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white tabular-nums font-semibold">
            Nuvé Store
          </span>
        </div>

        {/* Segmented Meters */}
        <div className="px-4 py-3.5 space-y-3.5">
          <SegmentedBar label="CPU Processor Load" value={usage.cpuLoad} warnAt={75} critAt={90} />
          <SegmentedBar label="Memory (RAM) Used" value={usage.memory} warnAt={72} critAt={88} />
          <SegmentedBar label="Disk Storage Used" value={usage.diskIo} warnAt={80} critAt={92} />
          <SegmentedBar label="Visitor Traffic Load" value={netPct} unit="%" warnAt={85} critAt={95} />
        </div>

        {/* Bottom Minor Anomalies Sub-Card */}
        <div
          className={`mx-4 mb-4 p-3 rounded-[10px] border transition-colors ${
            anomalies.length > 0
              ? "bg-red-500/15 border-red-400/40"
              : "bg-emerald-400/15 border-emerald-300/35"
          }`}
        >
          <div className="flex items-center gap-2 text-[12px] text-zinc-200">
            {anomalies.length > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span>
              <strong className="text-white font-semibold tabular-nums">{anomalies.length}</strong>{" "}
              {anomalies.length === 1 ? "issue spotted" : "issues spotted"}
            </span>
          </div>

          {anomalies.length > 0 ? (
            <ul className="mt-2.5 space-y-1.5">
              {anomalies.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onInspectAnomaly(item.serviceId)}
                    className="w-full text-left flex items-center gap-2 text-[11.5px] text-slate-100 hover:text-white transition-colors cursor-pointer group"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0 group-hover:scale-125 transition-transform" />
                    <span className="truncate">{item.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[11.5px] text-emerald-200 font-medium">
              Shoppers can browse and check out fast — no problems found.
            </p>
          )}
        </div>
      </div>
    );
  }
);
