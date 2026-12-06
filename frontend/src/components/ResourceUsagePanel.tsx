import React from "react";
import { Activity, AlertTriangle, CheckCircle2, Cpu, HardDrive, Layers, Wifi } from "lucide-react";
import type { MinorAnomaly, ResourceUsage, ServiceNode } from "../types";

interface Props {
  usage: ResourceUsage;
  anomalies: MinorAnomaly[];
  server?: ServiceNode;
  onInspectAnomaly: (serviceId: string) => void;
}

const SEGMENTS = 32;

const SegmentedBar: React.FC<{
  label: string;
  subLabel?: string;
  icon: React.ReactNode;
  value: number;
  unit?: string;
  warnAt?: number;
  critAt?: number;
}> = React.memo(({ label, subLabel, icon, value, unit = "%", warnAt = 72, critAt = 88 }) => {
  const clamped = Math.min(100, Math.max(0, value));
  const filledCount = Math.round((clamped / 100) * SEGMENTS);
  const isCritVal = clamped >= critAt;
  const isWarnVal = !isCritVal && clamped >= warnAt;
  const toneColor = isCritVal ? "text-red-400" : isWarnVal ? "text-amber-300" : "ui-accent-text";

  return (
    <div className="space-y-1.5 group">
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-slate-300 shrink-0">{icon}</span>
          <span className="text-slate-100 font-semibold truncate">{label}</span>
          {subLabel && (
            <span className="hidden sm:inline text-[10px] font-mono text-slate-400 truncate">
              · {subLabel}
            </span>
          )}
        </div>
        <span className={`font-bold tabular-nums font-mono shrink-0 ${toneColor}`}>
          {value}
          {unit}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-[3px] flex items-center gap-[2.5px]">
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const isFilled = i < filledCount;
          const isHead = isFilled && i === filledCount - 1;
          const isCrit = isFilled && i >= Math.floor(SEGMENTS * (critAt / 100));
          const isWarn = isFilled && !isCrit && i >= Math.floor(SEGMENTS * (warnAt / 100));
          const fillHex = isCrit ? "#EF4444" : isWarn ? "#F59E0B" : "var(--ui-accent, #E85D2A)";

          return (
            <div
              key={i}
              className={`h-[12px] flex-1 rounded-[1.5px] transition-all duration-300 ${
                !isFilled ? "meter-slot-empty" : ""
              } ${isHead ? "animate-pulse" : ""}`}
              style={
                isFilled
                  ? {
                      background: fillHex,
                      boxShadow: isHead ? `0 0 8px rgba(var(--ui-accent-rgb, 232,93,42), 0.7)` : undefined,
                      opacity: isHead ? 1 : 0.9,
                    }
                  : undefined
              }
            />
          );
        })}
        {filledCount > 0 && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent meter-sweep-bar"
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
});

export const ResourceUsagePanel: React.FC<Props> = React.memo(
  ({ usage, anomalies, server, onInspectAnomaly }) => {
    const netPct = Math.min(100, Math.max(2, Math.round(usage.networkTx)));
    const cpuPen =
      usage.cpuLoad >= 80
        ? Math.min(40, (usage.cpuLoad - 60) * 0.9)
        : Math.max(0, (usage.cpuLoad - 50) * 0.2);
    const memPen =
      usage.memory >= 75
        ? Math.min(40, (usage.memory - 55) * 0.9)
        : Math.max(0, (usage.memory - 50) * 0.15);
    const anomPen = anomalies.length > 0 ? 18 : 0;
    const healthScore = Math.max(8, Math.min(100, Math.round(100 - cpuPen - memPen - anomPen)));
    const ringCircumference = 2 * Math.PI * 20;
    const ringOffset = ringCircumference * (1 - healthScore / 100);
    const scoreStroke = healthScore >= 85 ? "#10B981" : healthScore >= 60 ? "#F59E0B" : "#EF4444";

    const uptimeText = server
      ? server.uptime >= 60
        ? `${Math.floor(server.uptime / 60)}m uptime`
        : `${Math.round(server.uptime)}s uptime`
      : "1.5s poll";

    return (
      <div className="glass-card rounded-[12px] flex flex-col justify-between transition-colors h-full">
        {/* Header with Animated Heartbeat + Overall Health Ring */}
        <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-7 h-7 rounded-[7px] bg-sky-400/20 border border-sky-300/45 flex items-center justify-center text-sky-200 shrink-0">
              <Activity className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[13.5px] font-semibold text-white truncate">
                  Server Health Meters
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-400/18 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  LIVE
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                <svg width="38" height="10" viewBox="0 0 38 10" className="shrink-0">
                  <polyline
                    fill="none"
                    stroke={scoreStroke}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="ekg-trace-anim"
                    points="0,6 7,6 10,2 13,9 16,1 19,7 24,6 38,6"
                  />
                </svg>
                <span className="truncate">
                  {server ? `${server.responseMs} ms probe · ${uptimeText}` : "psutil telemetry"}
                </span>
              </div>
            </div>
          </div>

          <div className="relative w-12 h-12 flex items-center justify-center shrink-0" title="Overall live store health score">
            <svg className="absolute inset-0 w-12 h-12 radar-spin-slow opacity-45" viewBox="0 0 48 48">
              <circle
                cx="24"
                cy="24"
                r="22.5"
                fill="none"
                stroke={scoreStroke}
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            </svg>
            <svg className="w-11 h-11 -rotate-90" viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="4" />
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke={scoreStroke}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700"
              />
            </svg>
            <span className="absolute text-[11px] font-bold text-white tabular-nums font-mono">{healthScore}</span>
          </div>
        </div>

        {/* Real-Time Animated Telemetry Gauges */}
        <div className="px-4 py-3.5 space-y-3">
          <SegmentedBar
            label="CPU Processor"
            subLabel="psutil"
            icon={<Cpu className="w-3.5 h-3.5 text-[#E85D2A]" />}
            value={usage.cpuLoad}
            warnAt={75}
            critAt={90}
          />
          <SegmentedBar
            label="Memory (RAM)"
            subLabel="512 MB cap"
            icon={<Layers className="w-3.5 h-3.5 text-[#38BDF8]" />}
            value={usage.memory}
            warnAt={72}
            critAt={88}
          />
          <SegmentedBar
            label="Disk Storage"
            subLabel="container"
            icon={<HardDrive className="w-3.5 h-3.5 text-violet-400" />}
            value={usage.diskIo}
            warnAt={80}
            critAt={92}
          />
          <SegmentedBar
            label="Live Traffic Load"
            subLabel={server ? `${server.networkMbps} Mbps` : "12s window"}
            icon={<Wifi className="w-3.5 h-3.5 text-emerald-400" />}
            value={netPct}
            unit="%"
            warnAt={85}
            critAt={95}
          />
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
              <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 animate-pulse" />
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
