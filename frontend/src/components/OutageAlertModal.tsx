import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Bot,
  CheckCircle2,
  Minimize2,
  Play,
  Terminal,
} from "lucide-react";
import type { Incident, ServiceNode } from "../types";

interface Props {
  incident: Incident | null;
  server: ServiceNode | null;
  forceOpenKey?: number;
  onHealNow: (incidentId: string) => Promise<void>;
  onOpenFullDrawer: (incident: Incident) => void;
}

export const OutageAlertModal: React.FC<Props> = ({
  incident,
  server,
  forceOpenKey = 0,
  onHealNow,
  onOpenFullDrawer,
}) => {
  const [minimizedForId, setMinimizedForId] = useState<string | null>(null);
  const [healing, setHealing] = useState<boolean>(false);

  const serverIssue = server?.status === "Critical" || server?.status === "Warning";
  const activeKey = incident?.id ?? (serverIssue ? "live-outage" : null);

  useEffect(() => {
    if (!activeKey) {
      setMinimizedForId(null);
    }
  }, [activeKey]);

  useEffect(() => {
    if (forceOpenKey > 0) {
      setMinimizedForId(null);
    }
  }, [forceOpenKey]);

  const shouldShow =
    (incident && incident.status !== "Resolved" && incident.status !== "Rejected") ||
    serverIssue;

  if (!shouldShow || (activeKey && minimizedForId === activeKey)) return null;

  const isWarningOnly = server?.status === "Warning" && incident?.severity !== "Critical";

  const handleHeal = async () => {
    if (!incident) return;
    setHealing(true);
    try {
      await onHealNow(incident.id);
    } finally {
      setHealing(false);
    }
  };

  const canFixNow =
    incident &&
    (incident.status === "Analyzing" ||
      incident.status === "Awaiting Approval" ||
      incident.status === "Active");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-[620px] rounded-[16px] bg-[#110E10] border-2 shadow-2xl overflow-hidden ${
          isWarningOnly
            ? "border-amber-500/80 shadow-[0_0_80px_rgba(245,158,11,0.35)]"
            : "border-red-500/80 shadow-[0_0_90px_rgba(239,68,68,0.45)]"
        }`}
      >
        {/* Alert Banner */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isWarningOnly
              ? "bg-amber-500/15 border-amber-500/35"
              : "bg-red-600/20 border-red-500/40"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center animate-pulse shrink-0 ${
                isWarningOnly
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                  : "bg-red-500/20 border-red-500/50 text-red-400"
              }`}
            >
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <div
                className={`text-[11px] font-bold tracking-wider uppercase ${
                  isWarningOnly ? "text-amber-300" : "text-red-400"
                }`}
              >
                {isWarningOnly ? "ALERT: WEBSITE RUNNING SLOWLY" : "ALERT: WEBSITE IS DOWN OR STUCK"}
              </div>
              <h2 className="text-[16px] font-semibold text-white">
                {incident?.title || "Nuvé. Online Store Needs Attention"}
              </h2>
            </div>
          </div>
          {activeKey && (
            <button
              type="button"
              onClick={() => setMinimizedForId(activeKey)}
              className="px-2.5 py-1 rounded bg-[#1B1416] hover:bg-[#261B1E] border border-white/15 text-[11px] text-zinc-300 flex items-center gap-1 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Minimize</span>
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#181316] border border-white/10">
              <div className="text-[11px] text-zinc-400">Website Status</div>
              <div
                className={`text-[14px] font-bold mt-0.5 ${
                  isWarningOnly ? "text-amber-300" : "text-red-400"
                }`}
              >
                {isWarningOnly ? "Slow / Lagging" : "Down / Stuck"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#181316] border border-white/10">
              <div className="text-[11px] text-zinc-400">Server Memory Used</div>
              <div className="text-[16px] font-bold text-white tabular-nums mt-0.5">
                {server?.memory ?? 95}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#181316] border border-white/10">
              <div className="text-[11px] text-zinc-400">Page Load Time</div>
              <div className="text-[16px] font-bold text-amber-300 tabular-nums mt-0.5">
                {server?.responseMs ?? 3200} ms
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#161317] border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[#F97316]">
              <span className="flex items-center gap-1.5">
                <Bot className="w-4 h-4" />
                What Happened (TRIVORA AI Diagnosis)
              </span>
              <span className="px-2 py-0.5 rounded bg-[#24120D] border border-[#5B2516] text-[10.5px]">
                {incident?.status || "Detected"}
              </span>
            </div>
            <p className="text-[13px] text-zinc-100 leading-relaxed">
              {incident?.rootCauseSummary ||
                "The Nuvé. online store became unresponsive or very slow. Click Fix & Restore Website Now to restart the store cleanly."}
            </p>
            {incident?.doubleCheckNote && (
              <div className="pt-1.5 text-[11.5px] text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>AI Double-Check: {incident.doubleCheckNote}</span>
              </div>
            )}
          </div>

          {incident && incident.evidenceLogs.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0A090C] border border-white/10 text-[12px] text-zinc-300 space-y-1">
              <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mb-1">
                <Terminal className="w-3 h-3" />
                <span>Key Details Found</span>
              </div>
              {incident.evidenceLogs.slice(0, 3).map((line, i) => (
                <div key={i} className="truncate">
                  • {line}
                </div>
              ))}
            </div>
          )}

          {/* Action Bar — Always shows Fix button immediately */}
          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            {incident ? (
              <button
                type="button"
                onClick={() => {
                  if (activeKey) setMinimizedForId(activeKey);
                  onOpenFullDrawer(incident);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#1A1A22] hover:bg-[#24242F] border border-white/10 text-[12px] font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>See Step-by-Step Details</span>
              </button>
            ) : (
              <div />
            )}

            {incident?.status === "Remediating" || incident?.status === "Verifying" ? (
              <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[12.5px] font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 animate-spin" />
                <span>Fixing Website &amp; Checking Speed...</span>
              </div>
            ) : canFixNow ? (
              <button
                type="button"
                disabled={healing}
                onClick={handleHeal}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:from-[#d65020] hover:to-[#ea670c] text-white text-[13px] font-semibold shadow-[0_0_28px_rgba(232,93,42,0.5)] flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{healing ? "Fixing Website..." : "Fix & Restore Website Now"}</span>
              </button>
            ) : (
              <div className="px-4 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[12px] font-medium">
                Starting check...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
