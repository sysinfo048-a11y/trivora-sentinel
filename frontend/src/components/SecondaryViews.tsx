import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  GitBranch,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { api } from "../api";
import { AiEnginePanel } from "./AiEnginePanel";
import type { DashboardSnapshot, Incident, ScenarioType, SystemSettings } from "../types";

interface Props {
  tab: string;
  data: DashboardSnapshot;
  onInspectIncident: (inc: Incident) => void;
  onInspectServer: (serverId: string) => void;
  onSimulate: (scenario: ScenarioType) => Promise<void>;
  onUpdateSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onRefreshDashboard: () => Promise<void>;
}

export const SecondaryViews: React.FC<Props> = React.memo(({
  tab,
  data,
  onInspectIncident,
  onInspectServer,
  onSimulate,
  onUpdateSettings,
  onRefreshDashboard,
}) => {
  const [logFilter, setLogFilter] = useState<string>("ALL");
  const [safetyResult, setSafetyResult] = useState<{
    lines: string[];
    redactedCount: number;
    blockedCount: number;
  } | null>(null);
  const [evalReport, setEvalReport] = useState<{
    available?: boolean;
    generated_at?: string;
    runs?: Array<{
      scenario: string;
      detected_type?: string;
      final_action?: string;
      recovered?: boolean;
      mttr_s?: number | null;
      tokens?: number;
      cost_usd?: number;
      passed?: boolean;
    }>;
  } | null>(null);

  useEffect(() => {
    if (tab === "analytics" || tab === "performance" || tab === "uptime") {
      api
        .getEvalReport()
        .then((rep) => setEvalReport(rep as typeof evalReport))
        .catch(() => {});
    }
  }, [tab]);

  const runSafetyShieldTest = async () => {
    const res = await api.demoSafetyTest();
    setSafetyResult(res);
  };

  if (tab === "servers") {
    return (
      <div className="space-y-4">
        <div className="bg-[#111116]/95 border border-[#22222B] rounded-[11px] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-white">Managed Infrastructure &amp; Store Nodes</h2>
            <p className="text-[12px] text-zinc-400 mt-0.5">
              Live process telemetry sampled every {1.5}s directly from Nuvé. Storefront endpoints.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/control"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#161922] hover:bg-[#1F2432] border border-[#2D3648] text-sky-300 text-[12px] font-medium flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>Judge Control Sliders</span>
            </a>
            <button
              type="button"
              onClick={() => onSimulate("memory_leak")}
              className="px-3 py-1.5 rounded-lg bg-[#24120D] hover:bg-[#321811] border border-[#5B2516] text-[#F97316] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Inject Fault</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.servers.map((srv) => {
            const isCrit = srv.status === "Critical";
            const isWarn = srv.status === "Warning" || srv.status === "Healing";
            return (
              <div
                key={srv.id}
                onClick={() => onInspectServer(srv.id)}
                className="bg-[#111116]/95 hover:bg-[#15151C] border border-[#22222B] hover:border-[#353545] rounded-[12px] p-5 space-y-4 transition-all cursor-pointer shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isCrit ? "bg-red-500 animate-ping" : isWarn ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                        }`}
                      />
                      <h3 className="text-[15px] font-semibold text-white">
                        {srv.flag} {srv.name} <span className="font-mono text-xs text-zinc-400">({srv.id})</span>
                      </h3>
                    </div>
                    <p className="text-[12px] text-zinc-400 mt-1">
                      {srv.role} · {srv.region} · Release <code className="text-zinc-300">{srv.version}</code>
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                      isCrit
                        ? "bg-red-500/15 text-red-400 border-red-500/30"
                        : isWarn
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                        : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    }`}
                  >
                    {srv.status}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {[
                    { k: "CPU", v: `${srv.cpu}%`, pct: srv.cpu, accent: srv.cpu >= 80 ? "#EF4444" : "#E85D2A" },
                    { k: "Memory", v: `${srv.memory}%`, pct: srv.memory, accent: srv.memory >= 75 ? "#F59E0B" : "#38BDF8" },
                    { k: "Disk", v: `${srv.disk}%`, pct: srv.disk, accent: "#818CF8" },
                    { k: "Latency", v: `${srv.responseMs}ms`, pct: Math.min(100, Math.round(srv.responseMs / 25)), accent: srv.responseMs >= 800 ? "#EF4444" : "#10B981" },
                  ].map((m) => (
                    <div key={m.k} className="p-2.5 rounded-lg bg-[#0B0B0F] border border-[#1E1E27]">
                      <div className="text-[10.5px] text-zinc-500">{m.k}</div>
                      <div className="text-[15px] font-bold text-white tabular-nums mt-0.5">{m.v}</div>
                      <div className="mt-1.5 h-1 rounded-full bg-[#1D1D26] overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, Math.max(4, m.pct))}%`, backgroundColor: m.accent }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#1D1D25] flex items-center justify-between text-[11.5px] text-zinc-400">
                  <span>Last probe: {srv.lastChecked} · {srv.networkMbps} Mbps</span>
                  <span className="text-[#E85D2A] font-medium">Inspect Node →</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tab === "ai-agents") {
    const agents = [
      {
        name: "Monitor Agent",
        role: "Continuous Telemetry & Anomaly Detection",
        method: "IsolationForest (n=240 baseline) + Rolling Z-Score (>2.6σ)",
        status: "Active · Scoring 42 nodes",
        color: "#E85D2A",
      },
      {
        name: "RCA Investigator Agent",
        role: "Multi-Source Log Correlation & Causal Graph",
        method: "Dependency Traversal + Hybrid LLM / Pattern Matcher",
        status: `Ready · ${data.incidents.length} cases analyzed`,
        color: "#38BDF8",
      },
      {
        name: "Remediation Planner Agent",
        role: "Playbook Synthesis & Risk-Tier Safeguarding",
        method: "Blast-Radius Classifier + Human Approval Gate",
        status: data.settings.requireApprovalForHighRisk ? "Safeguard Active" : "Full Auto",
        color: "#818CF8",
      },
      {
        name: "Verification Agent",
        role: "Post-Action SLA Check & Fallback Trigger",
        method: "Pre/Post Latency, CPU, Memory Delta Verification",
        status: `${data.kpis.autoHealedCount} recoveries verified`,
        color: "#2DD4BF",
      },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {agents.map((ag) => (
            <div
              key={ag.name}
              className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: ag.color }}
                  />
                  <h3 className="text-[14px] font-semibold text-white">{ag.name}</h3>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#18181D] border border-[#26262F] text-[10.5px] text-zinc-300">
                  {ag.status}
                </span>
              </div>
              <p className="text-[12px] text-zinc-400">{ag.role}</p>
              <div className="px-3 py-2 rounded-md bg-[#0B0B0E] border border-[#1B1B22] font-mono text-[11px] text-zinc-300">
                {ag.method}
              </div>
            </div>
          ))}
        </div>

        {/* Dependency Topology Map */}
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white">
            <GitBranch className="w-4 h-4 text-[#E85D2A]" />
            <span>Service Dependency & Blast-Radius Map</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.servers.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => onInspectServer(node.id)}
                className="text-left p-3 rounded-lg bg-[#0D0D10] hover:bg-[#15151A] border border-[#1E1E26] transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-white font-medium">
                    {node.flag} {node.id}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      node.status === "Healthy"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : node.status === "Critical"
                        ? "bg-red-500/15 text-red-400"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {node.status}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">{node.role}</div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <span className="text-[10px] text-zinc-500">Depends on:</span>
                  {node.dependencies.map((d) => (
                    <span
                      key={d}
                      className="px-1.5 py-0.5 rounded bg-[#181820] text-[10px] text-zinc-300 font-mono"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === "alerts-incidents" || tab === "self-healing") {
    return (
      <div className="space-y-4">
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-white">
              {tab === "self-healing"
                ? "Self-Healing Operations & Safeguard Queue"
                : "Active Incidents & AI Anomaly Triage"}
            </h3>
            <p className="text-[12px] text-zinc-400 mt-0.5">
              Click any incident to review AI Root Cause Analysis, approve gated actions, or verify recovery.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSimulate("memory_leak")}
              className="px-2.5 py-1.5 rounded-md bg-[#24120D] hover:bg-[#321811] border border-[#5B2516] text-[#F97316] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3 h-3" />
              <span>Trigger Memory Exhaustion (Nuvé.)</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {data.incidents.map((inc) => (
            <div
              key={inc.id}
              onClick={() => onInspectIncident(inc)}
              className="bg-[#111114] hover:bg-[#141418] border border-[#1E1E24] hover:border-[#2C2C35] rounded-[10px] p-4 transition-colors cursor-pointer space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#18181E] border border-[#272730] text-zinc-200">
                    {inc.id}
                  </span>
                  <span className="text-[13.5px] font-semibold text-white">{inc.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500">{inc.detectedAt}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      inc.status === "Resolved"
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : inc.status === "Escalated"
                        ? "bg-red-500/15 text-red-400 border border-red-500/30"
                        : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    }`}
                  >
                    {inc.status}
                  </span>
                </div>
              </div>

              <p className="text-[12px] text-zinc-300 leading-relaxed">{inc.rootCauseSummary}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-400">
                <div className="flex items-center gap-3">
                  <span>Target: <strong className="text-zinc-200 font-mono">{inc.serviceId}</strong></span>
                  <span>Model: {inc.aiModelUsed}</span>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={api.getReportUrl(inc.id)}
                    download={`incident-${inc.id}.md`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E85D2A]" />
                    <span>Report (.md)</span>
                  </a>
                  <span className="text-[#E85D2A] font-medium">Open Details →</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Immutable Audit Trail */}
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1C1C22] flex items-center gap-2 text-[13px] font-medium text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Controlled Execution & Safeguard Audit Log</span>
          </div>
          <div className="divide-y divide-[#1B1B22]">
            {data.auditTrail.map((aud) => (
              <div key={aud.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                <div className="min-w-0">
                  <div className="text-zinc-200 font-medium">
                    {aud.action}{" "}
                    <span className="text-zinc-500 font-normal">on {aud.targetService}</span>
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">{aud.details}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-zinc-300">{aud.status}</div>
                  <div className="text-[10.5px] text-zinc-500">{aud.timestamp}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === "logs-rca") {
    const filteredLogs =
      logFilter === "ALL" ? data.logs : data.logs.filter((l) => l.level === logFilter);

    return (
      <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1C1C22] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white">
            <Terminal className="w-4 h-4 text-[#E85D2A]" />
            <span>Intelligent Log Stream & Correlation Traces</span>
          </div>
          <div className="flex items-center gap-1.5">
            {["ALL", "CRITICAL", "ERROR", "WARN", "INFO"].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLogFilter(lvl)}
                className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  logFilter === lvl
                    ? "bg-[#E85D2A] text-white"
                    : "bg-[#17171D] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-[#1A1A20] font-mono text-[11.5px]">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              onClick={() => onInspectServer(log.serviceId)}
              className="px-4 py-2.5 hover:bg-[#15151A] flex flex-wrap items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="text-zinc-500 shrink-0">{log.timestamp}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                    log.level === "CRITICAL"
                      ? "bg-red-500/15 text-red-400"
                      : log.level === "ERROR"
                      ? "bg-orange-500/15 text-orange-400"
                      : log.level === "WARN"
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {log.level}
                </span>
                <span className="text-[#38BDF8] shrink-0">{log.serviceId}</span>
                <span className="text-zinc-200 truncate">{log.message}</span>
              </div>
              <div className="text-zinc-500 text-[10.5px] shrink-0 tabular-nums">
                {log.correlationId} · {log.latencyMs}ms
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "knowledge-base") {
    return (
      <div className="space-y-3.5">
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <BookOpen className="w-4 h-4 text-[#E85D2A]" />
            <span>Operational Knowledge Base (Incident Memory)</span>
          </div>
          <p className="text-[12px] text-zinc-400 mt-1">
            Retained incident signatures and historical remediation outcomes used by the RCA Investigator Agent to accelerate future recovery.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {data.knowledgeBase.map((kb) => (
            <div
              key={kb.id}
              className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#E85D2A] font-semibold">{kb.id}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10.5px] font-medium tabular-nums">
                  {kb.successRate}% success
                </span>
              </div>
              <div className="text-[13px] font-semibold text-white">{kb.pattern}</div>
              <div className="text-[11.5px] text-zinc-400">
                <strong className="text-zinc-300">Root Cause:</strong> {kb.rootCause}
              </div>
              <div className="text-[11.5px] text-zinc-400">
                <strong className="text-zinc-300">Fix:</strong> {kb.recommendedFix}
              </div>
              <div className="pt-2 border-t border-[#1C1C23] flex justify-between text-[11px] text-zinc-500 tabular-nums">
                <span>{kb.occurrences} occurrences</span>
                <span>Avg MTTR {kb.avgMttrSec}s</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "architecture" || tab === "help-support") {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Layers className="w-4 h-4 text-[#E85D2A]" />
            <span>TRIVORA 2026: Project Sentinel Architecture</span>
          </div>
          <p className="text-[12.5px] text-zinc-400 leading-relaxed">
            Project Sentinel implements a closed-loop Autonomous Operations pipeline:
          </p>
          <ol className="space-y-2 text-[12px] text-zinc-300 list-decimal list-inside">
            <li>
              <strong className="text-white">Telemetry Ingestion:</strong> Continuous CPU, memory, disk I/O, network, and structured logs across multi-region clusters.
            </li>
            <li>
              <strong className="text-white">AI & Statistical Anomaly Detection:</strong> scikit-learn <code className="text-[#38BDF8]">IsolationForest</code> + rolling Z-score drift detection.
            </li>
            <li>
              <strong className="text-white">Multi-Agent Root Cause Analysis:</strong> Log correlation + service dependency traversal + optional Google Gemini 2.5 Flash reasoning.
            </li>
            <li>
              <strong className="text-white">Safeguarded Remediation:</strong> Low-risk playbooks auto-execute when Autonomous Mode is enabled; destructive actions (failover, rollback) enforce human sign-off.
            </li>
            <li>
              <strong className="text-white">Verification & Rollback:</strong> Post-remediation baseline verification with automatic fallback suggestion on failed recovery.
            </li>
          </ol>
        </div>

        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Operational Safeguards & AI Evaluation</span>
          </div>
          <div className="space-y-2.5 text-[12px] text-zinc-300">
            <div className="p-3 rounded-lg bg-[#0D0D10] border border-[#1E1E25]">
              <div className="font-medium text-white">Human-in-the-Loop Gate</div>
              <p className="text-zinc-400 mt-0.5">
                Actions tagged <code className="text-red-400">HIGH RISK</code> return HTTP 403 until explicitly approved by an authorized operator.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#0D0D10] border border-[#1E1E25]">
              <div className="font-medium text-white">Active AI Engine</div>
              <p className="text-zinc-400 mt-0.5">
                {data.settings.aiProvider} ·{" "}
                {data.settings.geminiConfigured
                  ? "Live Adaption Labs / Gemini API connected"
                  : "Deterministic + rule inference active (configure Adaption or Gemini key)"}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tab === "settings") {
    const activeInc = data.incidents.find(
      (i) => i.status !== "Resolved" && i.status !== "Rejected"
    );
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-5 space-y-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Cpu className="w-4 h-4 text-[#E85D2A]" />
            <span>Adaptive AI Model &amp; API Key Configuration</span>
          </div>
          <AiEnginePanel
            settings={data.settings}
            activeIncidentId={activeInc?.id ?? null}
            onUpdated={onRefreshDashboard}
          />
        </div>

        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-5 space-y-4">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Sparkles className="w-4 h-4 text-[#E85D2A]" />
            <span>Autonomous Operations &amp; Safeguard Policies</span>
          </div>

        <div className="space-y-3">
          <label className="flex items-center justify-between p-3.5 rounded-lg bg-[#0D0D10] border border-[#1F1F27] cursor-pointer">
            <div>
              <div className="text-[13px] font-medium text-white">Autonomous Self-Healing Mode</div>
              <div className="text-[11.5px] text-zinc-400">
                Automatically execute low/medium-risk remediations when anomalies are verified.
              </div>
            </div>
            <input
              type="checkbox"
              checked={data.settings.autonomousMode}
              onChange={(e) => onUpdateSettings({ autonomousMode: e.target.checked })}
              className="w-4 h-4 accent-[#E85D2A]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-lg bg-[#0D0D10] border border-[#1F1F27] cursor-pointer">
            <div>
              <div className="text-[13px] font-medium text-white">Require Human Approval for High-Risk Ops</div>
              <div className="text-[11.5px] text-zinc-400">
                Enforces safeguard gate for DB failover, cluster restarts, and deployment rollbacks.
              </div>
            </div>
            <input
              type="checkbox"
              checked={data.settings.requireApprovalForHighRisk}
              onChange={(e) => onUpdateSettings({ requireApprovalForHighRisk: e.target.checked })}
              className="w-4 h-4 accent-[#E85D2A]"
            />
          </label>

          <div className="p-3.5 rounded-lg bg-[#0D0D10] border border-[#1F1F27] flex items-center justify-between">
            <div>
              <div className="text-[13px] font-medium text-white">Anomaly Detection Sensitivity</div>
              <div className="text-[11.5px] text-zinc-400">
                Controls IsolationForest & Z-score alert thresholds.
              </div>
            </div>
            <select
              value={data.settings.anomalySensitivity}
              onChange={(e) =>
                onUpdateSettings({
                  anomalySensitivity: e.target.value as SystemSettings["anomalySensitivity"],
                })
              }
              className="bg-[#17171D] border border-[#282832] rounded-md px-2.5 py-1.5 text-[12px] text-zinc-100"
            >
              <option value="strict">Strict (2.6σ)</option>
              <option value="standard">Standard (3.0σ)</option>
              <option value="relaxed">Relaxed (3.5σ)</option>
            </select>
          </div>
        </div>
      </div>
      </div>
    );
  }

  // Live AI Scoreboard & Safety Shield view (analytics / uptime / performance / servers)
  const sb = data.evalScoreboard;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] text-zinc-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Fix Success Rate</span>
          </div>
          <div className="text-[26px] font-bold text-white tabular-nums">
            {sb.fixSuccessRate}%
          </div>
          <div className="text-[11.5px] text-zinc-400">
            {sb.fixedCount} of {sb.totalCaught} problems fixed &amp; verified
          </div>
        </div>

        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] text-zinc-400">
            <Bot className="w-4 h-4 text-[#E85D2A]" />
            <span>Average Fix Speed</span>
          </div>
          <div className="text-[26px] font-bold text-white tabular-nums">
            {sb.avgFixSec}s
          </div>
          <div className="text-[11.5px] text-zinc-400">
            vs {sb.manualBaselineSec}s manual troubleshooting
          </div>
        </div>

        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] text-zinc-400">
            <Cpu className="w-4 h-4 text-[#38BDF8]" />
            <span>Team Time Saved</span>
          </div>
          <div className="text-[26px] font-bold text-white tabular-nums">
            {Math.max(1, Math.round(sb.timeSavedSec / 60))} min
          </div>
          <div className="text-[11.5px] text-zinc-400">
            Active AI: {sb.aiModelName}
          </div>
        </div>

        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Privacy &amp; Hack Shield</span>
          </div>
          <div className="text-[26px] font-bold text-white tabular-nums">
            {sb.safetyBlocksCount}
          </div>
          <div className="text-[11.5px] text-zinc-400">
            Private customer details &amp; attacks blocked
          </div>
        </div>
      </div>

      {/* Interactive Privacy & Prompt-Injection Safety Shield Verification */}
      <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-[#E85D2A]" />
              <span>AI Safety &amp; Privacy Shield (Live Verification)</span>
            </div>
            <p className="text-[12px] text-zinc-400 mt-0.5">
              Automatically redacts customer emails, card numbers, and API keys, and blocks prompt injections hidden inside logs before sending data to the LLM.
            </p>
          </div>
          <button
            type="button"
            onClick={runSafetyShieldTest}
            className="px-3.5 py-1.5 rounded-lg bg-[#24120D] hover:bg-[#321811] border border-[#5B2516] text-[#F97316] text-[12px] font-medium cursor-pointer"
          >
            Run Shield Verification
          </button>
        </div>

        {safetyResult && (
          <div className="p-3 rounded-lg bg-[#0A0A0D] border border-[#22222A] space-y-2">
            <div className="flex items-center gap-3 text-[11.5px] text-emerald-400 font-medium">
              <span>✓ Private items hidden: {safetyResult.redactedCount}</span>
              <span>✓ Fake log commands blocked: {safetyResult.blockedCount}</span>
            </div>
            <div className="font-mono text-[11px] text-zinc-300 space-y-1">
              {safetyResult.lines.map((l, i) => (
                <div key={i} className={l.includes("BLOCKED") ? "text-red-400" : "text-emerald-300"}>
                  {l}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {evalReport?.available && evalReport.runs && evalReport.runs.length > 0 && (
        <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-medium text-white">
              Eval Harness Suite Report ({evalReport.generated_at?.slice(0, 19) ?? "latest"})
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#1E1E26] text-zinc-400">
                  <th className="py-2 pr-3">Scenario</th>
                  <th className="py-2 pr-3">Detected</th>
                  <th className="py-2 pr-3">Final Action</th>
                  <th className="py-2 pr-3">MTTR</th>
                  <th className="py-2 pr-3">Tokens / Cost</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1A21] text-zinc-200">
                {evalReport.runs.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3 font-mono">{r.scenario}</td>
                    <td className="py-2 pr-3">{r.detected_type ?? "—"}</td>
                    <td className="py-2 pr-3 font-mono text-[#38BDF8]">{r.final_action ?? "—"}</td>
                    <td className="py-2 pr-3 tabular-nums">{r.mttr_s != null ? `${r.mttr_s}s` : "—"}</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {r.tokens ?? 0} · ${(r.cost_usd ?? 0).toFixed(5)}
                    </td>
                    <td className="py-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                          r.passed ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        {r.passed ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-[#111114] border border-[#1E1E24] rounded-[10px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white">
            <Database className="w-4 h-4 text-[#E85D2A]" />
            <span>Watched Websites ({data.servers.length})</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.servers.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => onInspectServer(srv.id)}
              className="text-left p-3.5 rounded-lg bg-[#0D0D10] hover:bg-[#15151B] border border-[#1E1E26] transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12.5px] font-semibold text-white">
                  {srv.flag} {srv.name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10.5px] font-medium ${
                    srv.status === "Healthy"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : srv.status === "Critical"
                      ? "bg-red-500/15 text-red-400"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {srv.status}
                </span>
              </div>
              <div className="text-[11.5px] text-zinc-400">{srv.role}</div>
              <div className="grid grid-cols-3 gap-2 text-[11px] text-zinc-300 tabular-nums pt-1">
                <span>CPU {srv.cpu}%</span>
                <span>Mem {srv.memory}%</span>
                <span>{srv.responseMs}ms</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
