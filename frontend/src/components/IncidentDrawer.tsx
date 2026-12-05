import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  GitBranch,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import type { Incident, ServiceNode } from "../types";
import { api } from "../api";

interface Props {
  incident: Incident | null;
  server: ServiceNode | null;
  requireApprovalForHighRisk: boolean;
  onClose: () => void;
  onRemediate: (
    incidentId: string,
    actionId: string,
    approvedByHuman: boolean
  ) => Promise<void>;
  onReject: (incidentId: string) => Promise<void>;
  onSimulateForServer: (serviceId: string) => Promise<void>;
}

export const IncidentDrawer: React.FC<Props> = ({
  incident,
  server,
  requireApprovalForHighRisk,
  onClose,
  onRemediate,
  onReject,
  onSimulateForServer,
}) => {
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedEvId, setSelectedEvId] = useState<string | null>(null);
  const [similarInfo, setSimilarInfo] = useState<{
    count: number;
    lastFinalAction?: string | null;
    medianMttrSec?: number | null;
  } | null>(null);

  useEffect(() => {
    setSimilarInfo(null);
    setSelectedEvId(null);
    if (!incident?.id) return;
    let alive = true;
    api
      .getSimilarIncidents(incident.id)
      .then((res) => {
        if (alive) setSimilarInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [incident?.id]);

  if (!incident && !server) return null;

  const runAction = async (actionId: string, approvedByHuman: boolean) => {
    if (!incident) return;
    setBusyActionId(actionId);
    setErrorMsg(null);
    try {
      await onRemediate(incident.id, actionId, approvedByHuman);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setErrorMsg(msg || "Execution blocked by safety gate.");
    } finally {
      setBusyActionId(null);
    }
  };

  const isResolved = incident?.status === "Resolved";

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-black/55 backdrop-blur-sm">
      <div className="w-full max-w-[660px] h-full glass-sidebar border-l border-white/20 flex flex-col shadow-2xl overflow-hidden animate-view-enter">
        {/* Top Report Banner */}
        <div
          className={`px-5 py-4 border-b border-white/15 flex items-start justify-between gap-4 ${
            isResolved
              ? "bg-emerald-500/12"
              : incident
              ? "bg-orange-500/10"
              : "bg-sky-500/10"
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-orange-500/20 text-[#F97316] border border-orange-400/40 font-mono">
                {incident ? `REPORT · ${incident.id}` : "NODE INSPECTOR"}
              </span>
              {incident && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    incident.status === "Resolved"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                      : incident.status === "Escalated" || incident.status === "Rejected"
                      ? "bg-red-500/20 text-red-300 border border-red-400/40"
                      : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                  }`}
                >
                  {incident.status}
                </span>
              )}
              {server && (
                <span className="text-[11.5px] text-slate-200 font-medium">
                  {server.flag} {server.name}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-[17px] font-bold text-white leading-snug">
              {incident ? incident.title : `${server?.name} — Live Store Health`}
            </h2>
            <p className="text-[12px] text-slate-200 mt-0.5 flex flex-wrap items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-sky-300" />
              {incident ? (
                <span>
                  Detected: {incident.detectedAt}
                  {incident.resolvedAt ? ` · Fixed: ${incident.resolvedAt}` : ""}
                  {incident.mttrSeconds ? ` · Fix Speed: ${incident.mttrSeconds}s` : ""} · AI: {incident.aiModelUsed}
                </span>
              ) : (
                <span>
                  {server?.region} · Release {server?.version} · Checked {server?.lastChecked}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {incident && (
              <a
                href={`/api/incidents/${incident.id}/report`}
                download={`postmortem-${incident.id}.md`}
                className="btn-solid-cta px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 text-white text-[12px] font-semibold flex items-center gap-1.5 shadow-[0_4px_14px_rgba(249,115,22,0.35)]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .md</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg glass-inset text-slate-200 hover:text-white transition-colors cursor-pointer"
              title="Close Full Report"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Report Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {server && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: "Server Processor", val: `${server.cpu}%`, accent: server.cpu >= 80 ? "text-red-300" : "text-white" },
                { label: "Server Memory", val: `${server.memory}%`, accent: server.memory >= 75 ? "text-amber-300" : "text-sky-300" },
                { label: "Shopper Speed", val: `${server.responseMs} ms`, accent: server.responseMs >= 800 ? "text-red-300" : "text-emerald-300" },
                {
                  label: incident?.mttrSeconds ? "Fix Time" : "Health Risk",
                  val: incident?.mttrSeconds ? `${incident.mttrSeconds}s` : server.anomalyScore.toFixed(2),
                  accent: "text-white",
                },
              ].map((m) => (
                <div key={m.label} className="glass-card rounded-xl p-3">
                  <div className="text-[11px] text-slate-300">{m.label}</div>
                  <div className={`mt-1 text-[17px] font-bold tabular-nums ${m.accent}`}>{m.val}</div>
                </div>
              ))}
            </div>
          )}

          {!incident && server && (
            <div className="glass-card rounded-xl p-4 space-y-3 border-l-4 border-l-emerald-400">
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-emerald-300">
                <ShieldCheck className="w-4 h-4" />
                <span>Nuvé. Shop Is Running Cleanly &amp; Fast</span>
              </div>
              <p className="text-[12.5px] text-slate-100 leading-relaxed">
                No active problems detected on <code className="text-sky-300">{server.id}</code>.
                Use Chaos Triggers on the overview or trigger a live memory leak below to watch Trivora detect, diagnose, and prove recovery.
              </p>
              <button
                type="button"
                onClick={() => onSimulateForServer(server.id)}
                className="btn-solid-cta px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Simulate Memory Leak on {server.name}</span>
              </button>
            </div>
          )}

          {incident && (
            <>
              {/* Plain-English Root Cause Executive Card */}
              <div className="glass-card rounded-xl p-4 space-y-3 border-l-4 border-l-[#F97316]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#F97316]">
                    <Bot className="w-4 h-4" />
                    <span>Why This Happened (Plain-English Summary)</span>
                  </div>
                  <span className="text-[11px] text-slate-200 tabular-nums flex items-center gap-2">
                    {incident.replayMode && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 font-semibold">
                        REPLAY
                      </span>
                    )}
                    <span>
                      {(incident.tokensIn ?? 0) > 0 || (incident.tokensOut ?? 0) > 0
                        ? `AI Cost: $${(incident.costUsd ?? 0).toFixed(5)} (${incident.tokensIn ?? 0}+${incident.tokensOut ?? 0} tokens)`
                        : "Evidence Verified"}
                    </span>
                  </span>
                </div>

                <p className="text-[13px] text-white leading-relaxed">{incident.rootCauseSummary}</p>

                {similarInfo && similarInfo.count > 0 && (
                  <div className="px-3 py-2 rounded-lg glass-inset text-[11.5px] text-slate-200 tabular-nums">
                    History Match: Seen <strong>{similarInfo.count}×</strong> before · Proven fix:{" "}
                    <span className="font-mono text-sky-300">{similarInfo.lastFinalAction || "reset_state"}</span> · Typical recovery:{" "}
                    <strong>{similarInfo.medianMttrSec ?? "—"}s</strong>
                  </div>
                )}

                {incident.evidenceItems && incident.evidenceItems.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-300 font-medium">Click Evidence ID to inspect:</span>
                      {incident.evidenceItems.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvId(selectedEvId === ev.id ? null : ev.id)}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10.5px] border transition-colors cursor-pointer ${
                            selectedEvId === ev.id
                              ? "bg-orange-500/25 border-orange-400 text-orange-100"
                              : "glass-inset text-sky-200 hover:border-white/40"
                          }`}
                        >
                          {ev.id} · {ev.kind}
                        </button>
                      ))}
                    </div>
                    {selectedEvId &&
                      (() => {
                        const chosen = incident.evidenceItems?.find((e) => e.id === selectedEvId);
                        if (!chosen) return null;
                        return (
                          <pre className="p-3 rounded-lg glass-inset text-[11px] text-slate-100 font-mono overflow-x-auto max-h-44">
                            {`${chosen.id} (${chosen.source} — ${chosen.query})\n${JSON.stringify(chosen.observed, null, 2)}`}
                          </pre>
                        );
                      })()}
                  </div>
                )}

                {incident.doubleCheckNote && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[12px] text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                    <span>AI Double-Check: {incident.doubleCheckNote}</span>
                  </div>
                )}

                {incident.affectedDependencies.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                    <GitBranch className="w-3.5 h-3.5 text-sky-300" />
                    <span>Connected Stack:</span>
                    {incident.affectedDependencies.map((dep) => (
                      <span key={dep} className="px-2 py-0.5 rounded glass-inset text-sky-200 font-mono text-[10.5px]">
                        {dep}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Post-Recovery Verification Result (Shown Promoted Near Top if Resolved!) */}
              {incident.verification && (
                <div
                  className={`glass-card rounded-xl p-4 space-y-3 border-l-4 ${
                    incident.verification.verified ? "border-l-emerald-400" : "border-l-red-400"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-[13px] font-bold flex items-center gap-2 ${
                        incident.verification.verified ? "text-emerald-300" : "text-red-300"
                      }`}
                    >
                      {incident.verification.verified ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <AlertTriangle className="w-4 h-4" />
                      )}
                      <span>Proof the Store Really Recovered</span>
                    </span>
                    <span className="text-[11px] text-slate-300">
                      Attempt {incident.verification.attempts ?? 1} · {incident.verification.checkedAt}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-white">{incident.verification.summary}</p>
                  {incident.verification.checks && incident.verification.checks.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {incident.verification.checks.map((chk, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between px-3 py-2 rounded-lg glass-inset text-[11.5px]"
                        >
                          <span className={chk.passed ? "text-emerald-300 font-medium" : "text-red-300 font-medium"}>
                            {chk.passed ? "✓" : "✗"} {chk.name}
                          </span>
                          <span className="text-slate-200 font-mono tabular-nums">
                            {chk.observed} <span className="text-slate-400">({chk.threshold})</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
                    <div className="p-2.5 rounded-lg glass-inset">
                      <div className="text-slate-300">Page Speed</div>
                      <div className="text-white font-bold tabular-nums mt-0.5">
                        {incident.verification.preActionLatencyMs}ms → {incident.verification.postActionLatencyMs}ms
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg glass-inset">
                      <div className="text-slate-300">Processor</div>
                      <div className="text-white font-bold tabular-nums mt-0.5">
                        {incident.verification.preActionCpu}% → {incident.verification.postActionCpu}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg glass-inset">
                      <div className="text-slate-300">Memory</div>
                      <div className="text-white font-bold tabular-nums mt-0.5">
                        {incident.verification.preActionMemory}% → {incident.verification.postActionMemory}%
                      </div>
                    </div>
                  </div>
                  {incident.verification.fallbackSuggested && (
                    <div className="text-[12px] text-amber-200 pt-1">
                      Next Fallback Step: {incident.verification.fallbackSuggested}
                    </div>
                  )}
                </div>
              )}

              {/* Step-by-Step AI Recovery Timeline */}
              <div className="glass-card rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-[13px] font-bold text-white">
                  <Activity className="w-4 h-4 text-sky-400" />
                  <span>Step-by-Step AI Timeline</span>
                </div>
                <div className="space-y-2">
                  {incident.agentPipeline.map((step, idx) => (
                    <div key={`${step.agent}-${idx}`} className="p-3 rounded-lg glass-inset flex items-start gap-3">
                      <div className="mt-0.5">
                        {step.status === "completed" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : step.status === "awaiting_approval" ? (
                          <ShieldAlert className="w-4 h-4 text-amber-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-300" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-white">{step.agent}</span>
                          <span className="text-[10.5px] text-slate-300 tabular-nums">
                            {step.timestamp} · {Math.round(step.confidence * 100)}% confidence
                          </span>
                        </div>
                        <p className="text-[12px] text-slate-200 mt-0.5">{step.summary}</p>
                        {step.evidence.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {step.evidence.filter(Boolean).map((ev, i) => (
                              <span key={i} className="px-2 py-0.5 rounded bg-white/10 text-[10.5px] text-sky-200 font-mono">
                                {ev}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Fix Actions */}
              <div className="glass-card rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-white">
                    <ShieldCheck className="w-4 h-4 text-[#F97316]" />
                    <span>Recommended Fix Plan</span>
                  </div>
                  <span className="text-[11px] text-slate-300">
                    Safety Gate: {requireApprovalForHighRisk ? "Human Click Required" : "Automatic"}
                  </span>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-400/40 text-[12px] text-red-200">
                    {errorMsg}
                  </div>
                )}

                {incident.recommendedActions.length === 0 ? (
                  <div className="text-[12px] text-slate-300">
                    Waiting for AI Watchdog &amp; Investigator to finish inspecting...
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {incident.recommendedActions.map((act) => {
                      const isBusy = busyActionId === act.id;
                      const canExecute = incident.status === "Awaiting Approval" || incident.status === "Analyzing";
                      return (
                        <div key={act.id} className="p-3 rounded-lg glass-inset space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-semibold text-white">{act.title}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    act.riskLevel === "high"
                                      ? "bg-red-500/20 text-red-300 border border-red-400/40"
                                      : act.riskLevel === "medium"
                                      ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                                  }`}
                                >
                                  {act.riskLevel} risk
                                </span>
                              </div>
                              <p className="text-[12px] text-slate-200 mt-0.5">{act.description}</p>
                            </div>
                            <span className="text-[11px] text-slate-300 shrink-0 tabular-nums">
                              ~{act.estimatedMttrSec}s fix
                            </span>
                          </div>

                          <div className="px-2.5 py-1.5 rounded bg-slate-950/50 border border-white/15 font-mono text-[11px] text-sky-300 overflow-x-auto">
                            $ {act.command}
                          </div>

                          {act.outcome && (
                            <div className="text-[12px] text-emerald-200 glass-inset px-2.5 py-1.5 rounded">
                              {act.outcome}
                            </div>
                          )}

                          {canExecute && act.status !== "executed" && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => runAction(act.id, true)}
                                className="btn-solid-cta px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Play className="w-3.5 h-3.5 fill-white" />
                                <span>{isBusy ? "Healing Nuvé..." : "Approve & Heal Website"}</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onReject(incident.id)}
                                className="px-3 py-1.5 rounded-lg glass-inset hover:bg-white/15 text-slate-200 text-[11.5px] flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Dismiss</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Correlated Log Evidence */}
              <div className="glass-card rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-[13px] font-bold text-white">
                  <Terminal className="w-4 h-4 text-sky-300" />
                  <span>Sanitized Server Logs Captured</span>
                </div>
                <div className="rounded-lg glass-inset p-3 font-mono text-[11px] space-y-1 text-slate-200 overflow-x-auto max-h-52 overflow-y-auto">
                  {incident.evidenceLogs.length > 0 ? (
                    incident.evidenceLogs.map((l, i) => (
                      <div
                        key={i}
                        className={
                          l.includes("CRITICAL") || l.includes("503")
                            ? "text-red-300"
                            : l.includes("ERROR") || l.includes("WARN")
                            ? "text-amber-200"
                            : "text-slate-200"
                        }
                      >
                        {l}
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-300">Collecting live logs from Nuvé....</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
