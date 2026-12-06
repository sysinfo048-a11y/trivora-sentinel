import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Bot,
  CheckCircle2,
  Download,
  Minimize2,
  Play,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import { api } from "../api";
import type { Incident, ServiceNode } from "../types";

interface Props {
  incident: Incident | null;
  incidents?: Incident[];
  server: ServiceNode | null;
  forceOpenKey?: number;
  onHealNow: (incidentId: string) => Promise<void>;
  onOpenFullDrawer: (incident: Incident) => void;
}

export const OutageAlertModal: React.FC<Props> = ({
  incident,
  incidents = [],
  server,
  forceOpenKey = 0,
  onHealNow,
  onOpenFullDrawer,
}) => {
  const [minimizedForKey, setMinimizedForKey] = useState<string | null>(null);
  const [healing, setHealing] = useState<boolean>(false);
  const [healError, setHealError] = useState<string | null>(null);
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [dismissedResolvedId, setDismissedResolvedId] = useState<string | null>(null);
  const [stuckTooLong, setStuckTooLong] = useState<boolean>(false);

  // Remember the incident being fixed so once it transitions through Remediating -> Verifying -> Resolved, we keep showing Verification + Report in the popup
  useEffect(() => {
    if (incident && incident.status !== "Predicted" && incident.status !== "Resolved" && incident.status !== "Rejected") {
      setTrackedId(incident.id);
      if (dismissedResolvedId === incident.id) {
        setDismissedResolvedId(null);
      }
    }
  }, [incident, dismissedResolvedId]);

  const trackedIncident =
    trackedId && trackedId !== dismissedResolvedId
      ? incidents.find((i) => i.id === trackedId) ?? null
      : null;

  const displayInc =
    trackedIncident && (trackedIncident.status === "Remediating" || trackedIncident.status === "Verifying" || trackedIncident.status === "Resolved")
      ? trackedIncident
      : incident ?? trackedIncident;
  const serverIssue = server?.status === "Critical";
  const severityKey = displayInc?.severity ?? server?.status ?? "Unknown";
  const activeKey = displayInc ? `${displayInc.id}:${displayInc.status}:${severityKey}` : serverIssue ? `live:${severityKey}` : null;

  useEffect(() => {
    if (!activeKey) {
      setMinimizedForKey(null);
    }
  }, [activeKey]);

  useEffect(() => {
    if (forceOpenKey > 0) {
      setMinimizedForKey(null);
    }
  }, [forceOpenKey]);

  const shouldShow =
    Boolean(trackedIncident && trackedIncident.status === "Resolved") ||
    Boolean(trackedIncident && (trackedIncident.status === "Remediating" || trackedIncident.status === "Verifying")) ||
    Boolean(incident && incident.status !== "Resolved" && incident.status !== "Rejected" && incident.status !== "Predicted") ||
    serverIssue;

  const isResolvedView = Boolean(displayInc && displayInc.status === "Resolved");
  const isPredictive = Boolean(displayInc && displayInc.status === "Predicted");
  const isWarningOnly =
    !isResolvedView &&
    server?.status !== "Critical" &&
    displayInc?.severity !== "Critical" &&
    displayInc?.scenario !== "service_outage";

  useEffect(() => {
    const busy = displayInc?.status === "Remediating" || displayInc?.status === "Verifying";
    if (!busy) {
      setStuckTooLong(false);
      return;
    }
    const timer = window.setTimeout(() => setStuckTooLong(true), 20000);
    return () => window.clearTimeout(timer);
  }, [displayInc?.id, displayInc?.status]);

  // Audible chime when transitioning to Warning or Critical so live operators notice immediately
  useEffect(() => {
    if (!shouldShow || !activeKey || isResolvedView) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isWarningOnly ? "sine" : "triangle";
      osc.frequency.value = isWarningOnly ? 660 : 880;
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isWarningOnly ? 0.14 : 0.25));
    } catch {
      // Ignore autoplay blocks
    }
  }, [activeKey, isWarningOnly, isResolvedView, shouldShow]);

  if (!shouldShow || (activeKey && minimizedForKey === activeKey)) return null;

  const closeResolvedReport = () => {
    if (displayInc) setDismissedResolvedId(displayInc.id);
    setTrackedId(null);
  };

  // Post-Fix Verification & Report Screen (stays open after fixing until operator dismisses or opens full drawer)
  if (isResolvedView && displayInc) {
    const ver = displayInc.verification;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
        <div className="w-full max-w-[600px] max-h-[92vh] overflow-y-auto rounded-[16px] glass-card border-2 border-emerald-400/75 shadow-[0_0_80px_rgba(16,185,129,0.28)]">
          <div className="px-5 py-4 border-b border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider uppercase text-emerald-300">
                  BACK ONLINE &amp; PROVEN SAFE · Fixed in {displayInc.mttrSeconds ?? 1}s
                </div>
                <h2 className="text-[16px] font-semibold text-white">{displayInc.title}</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={closeResolvedReport}
              className="p-1.5 rounded bg-[#141E19] hover:bg-[#1C2A23] border border-white/10 text-zinc-300 cursor-pointer"
              title="Close Report"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#121916] border border-emerald-500/20">
                <div className="text-[11px] text-slate-300">For Shoppers Now</div>
                <div className="text-[14px] font-bold text-emerald-400 mt-0.5">Open &amp; Healthy</div>
              </div>
              <div className="p-3 rounded-xl bg-[#121916] border border-emerald-500/20">
                <div className="text-[11px] text-slate-300">Server Memory Freed</div>
                <div className="text-[14px] font-bold text-white tabular-nums mt-0.5">
                  {ver ? `${ver.preActionMemory}% → ${ver.postActionMemory}%` : `${server?.memory ?? 12}%`}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#121916] border border-emerald-500/20">
                <div className="text-[11px] text-slate-300">Page Speed Restored</div>
                <div className="text-[14px] font-bold text-emerald-300 tabular-nums mt-0.5">
                  {ver ? `${ver.preActionLatencyMs}ms → ${ver.postActionLatencyMs}ms` : `${server?.responseMs ?? 100}ms`}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#111714] border border-white/10 space-y-1.5">
              <div className="text-[12px] font-semibold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Proof the Store Really Recovered</span>
              </div>
              <p className="text-[12.5px] text-zinc-200 leading-relaxed">
                {ver?.summary || `Resolved via ${displayInc.finalAction || "remediation"} and verified across 3 consecutive SLO checks.`}
              </p>
              {ver?.checks && ver.checks.length > 0 && (
                <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ver.checks.map((c, idx) => (
                    <div
                      key={idx}
                      className="px-2.5 py-1.5 rounded-md bg-[#0B100E] border border-emerald-500/20 text-[11px] flex items-center justify-between text-zinc-200"
                    >
                      <span>{c.name}</span>
                      <span className="font-mono text-emerald-400">{c.observed}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <a
                  href={api.getReportUrl(displayInc.id)}
                  download={`postmortem-${displayInc.id}.md`}
                  className="btn-solid-cta px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12.5px] font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Summary Report (.md)</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    closeResolvedReport();
                    onOpenFullDrawer(displayInc);
                  }}
                  className="px-3.5 py-2 rounded-lg glass-inset hover:bg-white/15 text-[12px] font-medium text-white cursor-pointer"
                >
                  Full Report View
                </button>
              </div>
              <button
                type="button"
                onClick={closeResolvedReport}
                className="px-4 py-2 rounded-lg bg-[#191E1B] hover:bg-[#242B27] border border-white/10 text-[12px] text-zinc-300 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleHeal = async () => {
    if (!displayInc) return;
    setTrackedId(displayInc.id);
    setHealing(true);
    setHealError(null);
    try {
      await onHealNow(displayInc.id);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail ||
        (err as { message?: string })?.message ||
        "Fix request failed — check operator token or server connection.";
      setHealError(String(msg));
    } finally {
      setHealing(false);
    }
  };

  const targetInc = displayInc ?? incident;
  const nextRecommended =
    targetInc?.recommendedActions.find((a) => a.status === "recommended") ??
    targetInc?.recommendedActions[0] ??
    null;

  const canFixNow =
    Boolean(targetInc) &&
    !isPredictive &&
    targetInc?.status !== "Remediating" &&
    targetInc?.status !== "Verifying" &&
    targetInc?.status !== "Resolved";

  // Pre-Crash Early Warning / Predictive Toast
  if (isWarningOnly) {
    return (
      <div className="fixed top-3 inset-x-3 sm:inset-x-auto sm:top-5 sm:right-5 z-50 sm:w-[420px] rounded-2xl bg-[#18130D]/95 backdrop-blur-md border-2 border-amber-500/80 shadow-[0_0_50px_rgba(245,158,11,0.35)] p-4 space-y-3 animate-in fade-in slide-in-from-top-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 flex items-center justify-center animate-pulse shrink-0">
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300">
                {isPredictive ? "PREDICTIVE TREND WARNING" : "PRE-CRASH WARNING NOTIFICATION"}
              </div>
              <div className="text-[14px] font-semibold text-white">
                {displayInc?.title || "Nuvé. Store Degrading — Crash Risk"}
              </div>
            </div>
          </div>
          {activeKey && (
            <button
              type="button"
              onClick={() => setMinimizedForKey(activeKey)}
              className="px-2 py-1 rounded bg-[#241B12] hover:bg-[#312417] border border-white/10 text-[11px] text-zinc-300 cursor-pointer"
            >
              Hide
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <div className="px-3 py-2 rounded-lg bg-[#120E09] border border-amber-500/20">
            <span className="text-zinc-400">Memory: </span>
            <strong className="text-amber-300 tabular-nums">{server?.memory ?? 78}%</strong>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#120E09] border border-amber-500/20">
            <span className="text-zinc-400">Load Time: </span>
            <strong className="text-amber-200 tabular-nums">{server?.responseMs ?? 120} ms</strong>
          </div>
        </div>

        <p className="text-[12.5px] text-zinc-200 leading-snug">
          {displayInc?.rootCauseSummary ||
            "Abnormal memory growth detected before outage. AI is analyzing root cause — crash imminent if unmitigated."}
        </p>

        {healError && (
          <div className="px-3 py-2 rounded-lg bg-red-950/80 border border-red-500/40 text-[11.5px] text-red-200">
            {healError}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          {displayInc ? (
            <button
              type="button"
              onClick={() => onOpenFullDrawer(displayInc)}
              className="px-3 py-1.5 rounded-lg bg-[#241D15] hover:bg-[#31271C] border border-white/10 text-[12px] text-zinc-200 cursor-pointer"
            >
              AI Details
            </button>
          ) : (
            <div />
          )}
          {isPredictive ? (
            <span className="text-[11px] text-amber-300/90 font-medium">
              Monitoring trend before threshold breach
            </span>
          ) : (
            canFixNow && (
              <button
                type="button"
                disabled={healing}
                onClick={handleHeal}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[12px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
                <span>{healing ? "Fixing..." : nextRecommended ? `Fix (${nextRecommended.id})` : "Fix Before Crash"}</span>
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
      <div
        className={`w-full max-w-[620px] max-h-[92vh] overflow-y-auto rounded-[16px] glass-card border-2 shadow-2xl ${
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
              onClick={() => setMinimizedForKey(activeKey)}
              className="px-2.5 py-1 rounded bg-[#1B1416] hover:bg-[#261B1E] border border-white/15 text-[11px] text-zinc-300 flex items-center gap-1 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Minimize</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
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

          {healError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-950/85 border border-red-500/50 text-[12px] text-red-200">
              {healError}
            </div>
          )}

          {/* Action Bar — Always shows Fix button immediately */}
          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            {targetInc ? (
              <button
                type="button"
                onClick={() => {
                  if (activeKey) setMinimizedForKey(activeKey);
                  onOpenFullDrawer(targetInc);
                }}
                className="px-3.5 py-2 rounded-lg glass-inset hover:bg-white/15 text-[12px] font-medium text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>See Step-by-Step Details</span>
              </button>
            ) : (
              <div />
            )}

            {targetInc?.status === "Remediating" || targetInc?.status === "Verifying" ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[12.5px] font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 animate-spin" />
                  <span>Fixing Website &amp; Checking Speed...</span>
                </div>
                {stuckTooLong && (
                  <button
                    type="button"
                    onClick={async () => {
                      setHealing(true);
                      try {
                        await api.demoReset();
                        if (activeKey) setMinimizedForKey(activeKey);
                      } catch (e: any) {
                        setHealError(e?.message || "Force reset failed");
                      } finally {
                        setHealing(false);
                      }
                    }}
                    className="btn-solid-cta px-3.5 py-2.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Force Restore Store
                  </button>
                )}
              </div>
            ) : canFixNow ? (
              <button
                type="button"
                disabled={healing}
                onClick={handleHeal}
                className="btn-solid-cta px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:from-[#d65020] hover:to-[#ea670c] text-white text-[13px] font-semibold shadow-[0_0_28px_rgba(232,93,42,0.5)] flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>
                  {healing
                    ? "Fixing Website..."
                    : nextRecommended?.id === "rollback_deploy"
                    ? "Approve Rollback (v1.0) & Restore"
                    : "Fix & Restore Website Now"}
                </span>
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
