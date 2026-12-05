import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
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
      setErrorMsg(msg || "Execution blocked by safeguard policy.");
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]">
      <div className="w-full max-w-[600px] h-full bg-[#0E0E12] border-l border-[#222229] flex flex-col shadow-2xl overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#1E1E25] flex items-start justify-between gap-4 bg-[#111115]">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10.5px] font-semibold uppercase tracking-wider bg-[#24120D] text-[#F97316] border border-[#5B2516]">
                {incident ? incident.id : "NODE TELEMETRY"}
              </span>
              {incident && (
                <span
                  className={`px-2 py-0.5 rounded text-[10.5px] font-medium ${
                    incident.status === "Resolved"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : incident.status === "Escalated" || incident.status === "Rejected"
                      ? "bg-red-500/15 text-red-400 border border-red-500/30"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {incident.status}
                </span>
              )}
              {server && (
                <span className="text-[11.5px] text-zinc-400 font-mono">
                  {server.flag} {server.name}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-[15px] font-semibold text-white">
              {incident ? incident.title : `${server?.name} — ${server?.role}`}
            </h2>
            <p className="text-[11.5px] text-zinc-400 mt-0.5">
              {incident
                ? `${incident.detectionMethod} · ${incident.aiModelUsed}`
                : `Region: ${server?.region} · Release ${server?.version} · Last checked ${server?.lastChecked}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {incident && (
              <a
                href={`/api/incidents/${incident.id}/report`}
                download={`incident-${incident.id}.md`}
                className="px-2.5 py-1 rounded-md bg-[#191920] hover:bg-[#23232C] border border-[#2C2C38] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#E85D2A]" />
                <span>Summary Report (.md)</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-[#1C1C22] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {server && (
            <div className="grid grid-cols-4 gap-2.5">
              {[
                { label: "CPU", val: `${server.cpu}%` },
                { label: "Memory", val: `${server.memory}%` },
                { label: "Latency", val: `${server.responseMs} ms` },
                { label: "Anomaly", val: server.anomalyScore.toFixed(2) },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-2.5 rounded-lg bg-[#131318] border border-[#202028]"
                >
                  <div className="text-[10.5px] text-zinc-500">{m.label}</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-white tabular-nums">
                    {m.val}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!incident && server && (
            <div className="p-4 rounded-lg bg-[#131318] border border-[#202028] space-y-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Nuvé. is healthy and monitored live</span>
              </div>
              <p className="text-[12px] text-zinc-400 leading-relaxed">
                No active incident on <code className="text-zinc-200">{server.id}</code>.
                Use Fault Controls on the dashboard to verify live detection, AI root-cause analysis, remediation, and SLO recovery.
              </p>
              <button
                type="button"
                onClick={() => onSimulateForServer(server.id)}
                className="px-3 py-1.5 rounded-md bg-[#24120D] hover:bg-[#321811] border border-[#5B2516] text-[#F97316] text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Inject Real Memory Leak on {server.name}</span>
              </button>
            </div>
          )}

          {incident && (
            <>
              {/* AI Root Cause Explanation */}
              <div className="p-3.5 rounded-lg bg-[#131318] border border-[#22222B] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F97316]">
                    <Bot className="w-4 h-4" />
                    <span>Why This Happened (AI Summary)</span>
                  </div>
                  <span className="text-[10.5px] text-zinc-400 tabular-nums flex items-center gap-2">
                    {incident.replayMode && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/35 text-purple-300 font-semibold">
                        REPLAY
                      </span>
                    )}
                    <span>
                      {(incident.tokensIn ?? 0) > 0 || (incident.tokensOut ?? 0) > 0
                        ? `${incident.tokensIn ?? 0}+${incident.tokensOut ?? 0} tok · $${(incident.costUsd ?? 0).toFixed(5)}`
                        : "AI Confidence"}
                    </span>
                  </span>
                </div>
                <p className="text-[12.5px] text-zinc-200 leading-relaxed">
                  {incident.rootCauseSummary}
                </p>
                {similarInfo && similarInfo.count > 0 && (
                  <div className="text-[11px] text-zinc-400 tabular-nums">
                    Seen {similarInfo.count}× before · last fix{" "}
                    <span className="font-mono text-zinc-200">{similarInfo.lastFinalAction || "n/a"}</span> · median{" "}
                    {similarInfo.medianMttrSec ?? "—"}s
                  </div>
                )}
                {incident.evidenceItems && incident.evidenceItems.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] text-zinc-500">Evidence IDs:</span>
                      {incident.evidenceItems.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvId(selectedEvId === ev.id ? null : ev.id)}
                          className={`px-2 py-0.5 rounded font-mono text-[10.5px] border transition-colors cursor-pointer ${
                            selectedEvId === ev.id
                              ? "bg-[#E85D2A]/20 border-[#E85D2A]/50 text-[#F97316]"
                              : "bg-[#181820] border-[#292935] text-zinc-300 hover:border-zinc-500"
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
                          <pre className="p-2.5 rounded-md bg-[#09090D] border border-[#23232D] text-[10.5px] text-zinc-300 font-mono overflow-x-auto max-h-40">
                            {`${chosen.id} (${chosen.source} — ${chosen.query})\n${JSON.stringify(chosen.observed, null, 2)}`}
                          </pre>
                        );
                      })()}
                  </div>
                )}
                {incident.doubleCheckNote && (
                  <div className="p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[11.5px] text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>AI Double-Check: {incident.doubleCheckNote}</span>
                  </div>
                )}
                {incident.affectedDependencies.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                    <GitBranch className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Runtime:</span>
                    {incident.affectedDependencies.map((dep) => (
                      <span
                        key={dep}
                        className="px-1.5 py-0.5 rounded bg-[#1A1A22] border border-[#282832] text-zinc-300 font-mono text-[10.5px]"
                      >
                        {dep}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Multi-Agent Pipeline */}
              <div className="p-3.5 rounded-lg bg-[#131318] border border-[#22222B] space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-zinc-100">
                  <Activity className="w-4 h-4 text-[#38BDF8]" />
                  <span>Step-by-Step AI Recovery</span>
                </div>
                <div className="space-y-2">
                  {incident.agentPipeline.map((step, idx) => (
                    <div
                      key={`${step.agent}-${idx}`}
                      className="p-2.5 rounded-md bg-[#0E0E12] border border-[#1E1E26] flex items-start gap-2.5"
                    >
                      <div className="mt-0.5">
                        {step.status === "completed" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : step.status === "awaiting_approval" ? (
                          <ShieldAlert className="w-4 h-4 text-amber-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-zinc-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-zinc-100">
                            {step.agent}
                          </span>
                          <span className="text-[10.5px] text-zinc-500 tabular-nums">
                            {step.timestamp} · {Math.round(step.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="text-[11.5px] text-zinc-400 mt-0.5">{step.summary}</p>
                        {step.evidence.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {step.evidence.filter(Boolean).map((ev, i) => (
                              <span
                                key={i}
                                className="px-1.5 py-0.5 rounded bg-[#17171E] text-[10px] text-zinc-300 font-mono"
                              >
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

              {/* Correlated Log Evidence */}
              <div className="p-3.5 rounded-lg bg-[#131318] border border-[#22222B] space-y-2">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-zinc-100">
                  <Terminal className="w-4 h-4 text-zinc-400" />
                  <span>Recent Server Messages</span>
                </div>
                <div className="rounded-md bg-[#09090C] border border-[#1B1B22] p-2.5 font-mono text-[11px] space-y-1 text-zinc-300 overflow-x-auto">
                  {incident.evidenceLogs.length > 0 ? (
                    incident.evidenceLogs.map((l, i) => (
                      <div
                        key={i}
                        className={
                          l.includes("CRITICAL") || l.includes("503")
                            ? "text-red-400"
                            : l.includes("ERROR") || l.includes("WARN")
                            ? "text-amber-300"
                            : "text-zinc-300"
                        }
                      >
                        {l}
                      </div>
                    ))
                  ) : (
                    <div className="text-zinc-500">Collecting live logs from Nuvé....</div>
                  )}
                </div>
              </div>

              {/* Safeguarded Remediation Workflows */}
              <div className="p-3.5 rounded-lg bg-[#131318] border border-[#22222B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-zinc-100">
                    <ShieldCheck className="w-4 h-4 text-[#E85D2A]" />
                    <span>Recommended Fix</span>
                  </div>
                  <span className="text-[10.5px] text-zinc-500">
                    Human approval: {requireApprovalForHighRisk ? "REQUIRED" : "AUTO"}
                  </span>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-[11.5px] text-red-300">
                    {errorMsg}
                  </div>
                )}

                {incident.recommendedActions.length === 0 ? (
                  <div className="text-[12px] text-zinc-400">
                    Waiting for Monitor &amp; RCA Investigator agents to finish diagnosing...
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {incident.recommendedActions.map((act) => {
                      const isBusy = busyActionId === act.id;
                      const canExecute =
                        incident.status === "Awaiting Approval" ||
                        incident.status === "Analyzing";
                      return (
                        <div
                          key={act.id}
                          className="p-3 rounded-lg bg-[#0E0E12] border border-[#21212A] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[12.5px] font-medium text-white">
                                  {act.title}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                    act.riskLevel === "high"
                                      ? "bg-red-500/15 text-red-400 border border-red-500/30"
                                      : act.riskLevel === "medium"
                                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                      : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  }`}
                                >
                                  {act.riskLevel} risk
                                </span>
                              </div>
                              <p className="text-[11.5px] text-zinc-400 mt-0.5">{act.description}</p>
                            </div>
                            <span className="text-[10.5px] text-zinc-500 shrink-0 tabular-nums">
                              ~{act.estimatedMttrSec}s MTTR
                            </span>
                          </div>

                          <div className="px-2.5 py-1.5 rounded bg-[#09090C] border border-[#1B1B22] font-mono text-[11px] text-[#38BDF8] overflow-x-auto">
                            $ {act.command}
                          </div>

                          {act.outcome && (
                            <div className="text-[11.5px] text-zinc-300 bg-[#15151C] px-2.5 py-1.5 rounded border border-[#23232D]">
                              {act.outcome}
                            </div>
                          )}

                          {canExecute && act.status !== "executed" && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => runAction(act.id, true)}
                                className="px-3 py-1.5 rounded-md bg-[#E85D2A] hover:bg-[#d65020] text-white text-[11.5px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>{isBusy ? "Healing Nuvé..." : "Approve & Heal Website"}</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onReject(incident.id)}
                                className="px-2.5 py-1.5 rounded-md bg-[#17171D] hover:bg-[#1F1F27] border border-[#282832] text-zinc-300 text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5 text-zinc-400" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Post-Recovery Verification Result */}
              {incident.verification && (
                <div
                  className={`p-3.5 rounded-lg border space-y-2 ${
                    incident.verification.verified
                      ? "bg-emerald-950/20 border-emerald-500/30"
                      : "bg-red-950/20 border-red-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[12px] font-semibold flex items-center gap-2 ${
                        incident.verification.verified ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {incident.verification.verified ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <AlertTriangle className="w-4 h-4" />
                      )}
                      Website Back Online Check
                    </span>
                    <span className="text-[10.5px] text-zinc-400">
                      Attempt {incident.verification.attempts ?? 1} · {incident.verification.checkedAt}
                    </span>
                  </div>
                  <p className="text-[12px] text-zinc-200">{incident.verification.summary}</p>
                  {incident.verification.checks && incident.verification.checks.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      {incident.verification.checks.map((chk, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0C0C10] border border-[#1E1E26] text-[11px]"
                        >
                          <span className={chk.passed ? "text-emerald-300" : "text-red-300"}>
                            {chk.passed ? "✓" : "✗"} {chk.name}
                          </span>
                          <span className="text-zinc-400 font-mono tabular-nums">
                            {chk.observed} <span className="text-zinc-600">({chk.threshold})</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 rounded bg-[#0C0C10] border border-[#1E1E26]">
                      <div className="text-zinc-500">Latency</div>
                      <div className="text-zinc-100 font-medium tabular-nums">
                        {incident.verification.preActionLatencyMs}ms →{" "}
                        {incident.verification.postActionLatencyMs}ms
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#0C0C10] border border-[#1E1E26]">
                      <div className="text-zinc-500">CPU Load</div>
                      <div className="text-zinc-100 font-medium tabular-nums">
                        {incident.verification.preActionCpu}% → {incident.verification.postActionCpu}%
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#0C0C10] border border-[#1E1E26]">
                      <div className="text-zinc-500">Memory</div>
                      <div className="text-zinc-100 font-medium tabular-nums">
                        {incident.verification.preActionMemory}% →{" "}
                        {incident.verification.postActionMemory}%
                      </div>
                    </div>
                  </div>
                  {incident.verification.fallbackSuggested && (
                    <div className="text-[11.5px] text-amber-300 pt-1">
                      Fallback Strategy: {incident.verification.fallbackSuggested}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
