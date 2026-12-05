import React from "react";
import { Activity, AlertTriangle, MoreVertical } from "lucide-react";
import type { MinorAnomaly, ResourceUsage } from "../types";

interface Props {
  usage: ResourceUsage;
  anomalies: MinorAnomaly[];
  onInspectAnomaly: (serviceId: string) => void;
}

const SEGMENTS = 34;

const SegmentedBar: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const filledCount = Math.round((Math.min(100, Math.max(0, value)) / 100) * SEGMENTS);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-[#9898A3]">{label}</span>
        <span className="font-medium text-[#E85D2A] tabular-nums">{value}%</span>
      </div>
      <div className="flex items-center gap-[2.5px]">
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const isFilled = i < filledCount;
          const isHigh = isFilled && i >= Math.floor(SEGMENTS * 0.72);
          return (
            <div
              key={i}
              className="h-[14px] flex-1 rounded-[1.5px] transition-colors duration-300"
              style={{
                backgroundColor: isFilled
                  ? isHigh
                    ? "#EF4444"
                    : "#E85D2A"
                  : "#222228",
                opacity: isFilled ? 0.92 : 0.85,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export const ResourceUsagePanel: React.FC<Props> = ({
  usage,
  anomalies,
  onInspectAnomaly,
}) => {
  return (
    <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] flex flex-col justify-between">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1C1C22] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-[6px] bg-[#17171C] border border-[#25252D] flex items-center justify-center text-zinc-400">
            <Activity className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13px] font-medium text-zinc-100">
            Resource Usage <span className="text-[#E85D2A] font-normal">(24h avg)</span>
          </span>
        </div>
        <button
          type="button"
          className="text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
          title="Resource telemetry options"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented Meters */}
      <div className="px-4 py-3.5 space-y-3.5">
        <SegmentedBar label="CPU Load" value={usage.cpuLoad} />
        <SegmentedBar label="Memory Used" value={usage.memory} />
        <SegmentedBar label="Storage Used" value={usage.diskIo} />
        <SegmentedBar label="Website Traffic" value={usage.networkTx} />
      </div>

      {/* Bottom Minor Anomalies Sub-Card */}
      <div className="mx-4 mb-4 p-3 rounded-[8px] bg-[#161213] border border-[#2B1D1E]">
        <div className="flex items-center gap-2 text-[12px] text-zinc-300">
          <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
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
                  className="w-full text-left flex items-center gap-2 text-[11.5px] text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer group"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E85D2A] shrink-0 group-hover:scale-125 transition-transform" />
                  <span className="truncate">{item.message}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[11.5px] text-emerald-400">
            Website is healthy and running smoothly.
          </p>
        )}
      </div>
    </div>
  );
};
