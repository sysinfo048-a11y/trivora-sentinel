import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Gauge,
  GitBranch,
  HelpCircle,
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

const JudgeExplainBanner: React.FC<{ title: string; subtitle: string; tip: string }> = ({
  title,
  subtitle,
  tip,
}) => (
  <div className="glass-card rounded-[12px] p-4 border-l-4 border-l-[#F97316] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="space-y-1">
      <h2 className="text-[16px] font-bold text-white">{title}</h2>
      <p className="text-[12.5px] text-slate-300">{subtitle}</p>
    </div>
    <div className="sm:max-w-[360px] px-3 py-2 rounded-lg bg-sky-500/12 border border-sky-400/30 text-[11.5px] text-sky-100 leading-snug shrink-0">
      <span className="font-bold text-sky-300 uppercase tracking-wide text-[10px] block mb-0.5">
        How to Explain to Judges
      </span>
      {tip}
    </div>
  </div>
);

export const SecondaryViews: React.FC<Props> = React.memo(
  ({
    tab,
    data,
    onInspectIncident,
    onInspectServer,
    onSimulate,
    onUpdateSettings,
    onRefreshDashboard,
  }) => {
    const [logFilter, setLogFilter] = useState<string>("ALL");
    const [busyAction, setBusyAction] = useState<string | null>(null);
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

    const runQuickControl = async (label: string, fn: () => Promise<unknown>) => {
      setBusyAction(label);
      try {
        await fn();
        await onRefreshDashboard();
      } finally {
        setBusyAction(null);
      }
    };

    const liveSrv = data.servers[0];

    if (tab === "servers") {
      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title="Watched Website & Server Node"
            subtitle="Live real-time health of the Nuvé. online store — sampled every second."
            tip="Tell judges: 'Trivora checks the actual store website and server process directly—no fake numbers. You can even spike CPU or crash it right here and watch Sentinel catch it.'"
          />

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/control"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Open CPU &amp; Speed Sliders</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runQuickControl("slow", () => api.demoSlow())}
              className="px-3.5 py-2 rounded-lg bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/45 text-amber-200 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {busyAction === "slow" ? "Slowing..." : "Make Store Slow"}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runQuickControl("crash", () => api.demoCrash())}
              className="px-3.5 py-2 rounded-lg bg-red-500/18 hover:bg-red-500/28 border border-red-400/45 text-red-200 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {busyAction === "crash" ? "Crashing..." : "Simulate 503 Crash"}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onSimulate("memory_leak")}
              className="px-3.5 py-2 rounded-lg bg-orange-500/18 hover:bg-orange-500/28 border border-orange-400/45 text-orange-200 text-[12px] font-semibold cursor-pointer"
            >
              Simulate Memory Leak
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runQuickControl("reset", () => api.demoControl({ reset: true }))}
              className="px-3.5 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {busyAction === "reset" ? "Restoring..." : "Restore Healthy Now"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.servers.map((srv) => {
              const isCrit = srv.status === "Critical";
              const isWarn = srv.status === "Warning" || srv.status === "Healing";
              return (
                <div
                  key={srv.id}
                  onClick={() => onInspectServer(srv.id)}
                  className="glass-card glass-card-hover rounded-[12px] p-5 space-y-4 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isCrit
                              ? "bg-red-500 animate-ping"
                              : isWarn
                              ? "bg-amber-400 animate-pulse"
                              : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                          }`}
                        />
                        <h3 className="text-[15.5px] font-bold text-white">
                          {srv.flag} {srv.name}{" "}
                          <span className="font-mono text-xs text-slate-200">({srv.id})</span>
                        </h3>
                      </div>
                      <p className="text-[12px] text-slate-300 mt-1">
                        Online Shopping Backend · {srv.region} · Release{" "}
                        <code className="text-sky-300">{srv.version}</code>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                        isCrit
                          ? "bg-red-500/18 text-red-300 border-red-400/40"
                          : isWarn
                          ? "bg-amber-500/18 text-amber-200 border-amber-400/40"
                          : "bg-emerald-500/18 text-emerald-300 border-emerald-400/40"
                      }`}
                    >
                      {srv.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    {[
                      { k: "CPU Load", v: `${srv.cpu}%`, pct: srv.cpu, accent: srv.cpu >= 80 ? "#EF4444" : "#F97316" },
                      { k: "Memory", v: `${srv.memory}%`, pct: srv.memory, accent: srv.memory >= 75 ? "#F59E0B" : "#38BDF8" },
                      { k: "Storage", v: `${srv.disk}%`, pct: srv.disk, accent: "#818CF8" },
                      {
                        k: "Speed",
                        v: `${srv.responseMs}ms`,
                        pct: Math.min(100, Math.round(srv.responseMs / 25)),
                        accent: srv.responseMs >= 800 ? "#EF4444" : "#10B981",
                      },
                    ].map((m) => (
                      <div key={m.k} className="p-2.5 rounded-lg bg-white/[0.08] border border-white/15">
                        <div className="text-[10.5px] text-slate-200">{m.k}</div>
                        <div className="text-[15.5px] font-bold text-white tabular-nums mt-0.5">{m.v}</div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(6, m.pct))}%`, backgroundColor: m.accent }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11.5px] text-slate-300">
                    <span>Last checked: {srv.lastChecked} · Traffic: {srv.networkMbps} Mbps</span>
                    <span className="text-[#F97316] font-semibold">Open Server Details →</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (tab === "uptime" || tab === "performance") {
      const lat = liveSrv?.responseMs ?? 0;
      const cpu = liveSrv?.cpu ?? 0;
      const mem = liveSrv?.memory ?? 0;
      const net = liveSrv?.networkMbps ?? 0;
      const isFast = lat < 800;

      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title={tab === "uptime" ? "Website Uptime & Page Speed SLA" : "Live Server Speed & Resource Health"}
            subtitle={
              tab === "uptime"
                ? "Tracks whether real visitors can load product pages quickly (target under 800 milliseconds)."
                : "Shows processor load, memory pressure, and network responsiveness right now."
            }
            tip={
              tab === "uptime"
                ? "Tell judges: 'A site can look up internally while shoppers wait 3 seconds per page. Trivora measures real HTTP product page speed and alerts before users leave.'"
                : "Tell judges: 'You can drag the CPU or Memory slider in Judge Control to watch these meters rise in real time and trigger automatic AI diagnosis.'"
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-emerald-400">
              <div className="flex items-center gap-2 text-[12px] text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Website Availability</span>
              </div>
              <div className="text-[28px] font-bold text-white tabular-nums">{data.kpis.globalUptime}%</div>
              <div className="text-[11.5px] text-emerald-300">Checked every 1.5 seconds</div>
            </div>

            <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-sky-400">
              <div className="flex items-center gap-2 text-[12px] text-slate-300">
                <Clock className="w-4 h-4 text-sky-400" />
                <span>Product Page Load Speed</span>
              </div>
              <div className={`text-[28px] font-bold tabular-nums ${isFast ? "text-sky-300" : "text-red-400"}`}>
                {lat} ms
              </div>
              <div className="text-[11.5px] text-slate-200">Goal: under 800 ms ({isFast ? "Fast & Healthy" : "Slowdown Alert"})</div>
            </div>

            <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-[#F97316]">
              <div className="flex items-center gap-2 text-[12px] text-slate-300">
                <Cpu className="w-4 h-4 text-[#F97316]" />
                <span>Processor (CPU) Usage</span>
              </div>
              <div className={`text-[28px] font-bold tabular-nums ${cpu >= 80 ? "text-red-400" : "text-white"}`}>
                {cpu}%
              </div>
              <div className="text-[11.5px] text-slate-200">Alert triggers at 80%+ sustained</div>
            </div>

            <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-violet-400">
              <div className="flex items-center gap-2 text-[12px] text-slate-300">
                <Gauge className="w-4 h-4 text-violet-400" />
                <span>Memory (RAM) &amp; Traffic</span>
              </div>
              <div className="text-[28px] font-bold text-white tabular-nums">{mem}%</div>
              <div className="text-[11.5px] text-slate-200">Traffic speed: {net} Mbps</div>
            </div>
          </div>

          <div className="glass-card rounded-[12px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
                <Activity className="w-4 h-4 text-sky-400" />
                <span>Recent Speed &amp; Health Snapshots</span>
              </div>
              <a
                href="/control"
                target="_blank"
                rel="noreferrer"
                className="text-[12px] text-sky-300 hover:text-sky-200 font-medium flex items-center gap-1"
              >
                <span>Control with Sliders</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {data.responseTimeSeries.slice(-12).map((pt, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border text-[11.5px] tabular-nums ${
                    pt.anomaly
                      ? "bg-red-500/12 border-red-400/40 text-red-200"
                      : "bg-white/[0.08] border-white/15 text-slate-200"
                  }`}
                >
                  <div className="text-[10px] text-slate-200">{pt.timestamp}</div>
                  <div className="font-bold text-[14px] mt-0.5">{pt.latencyMs} ms</div>
                  <div className="text-[10.5px] text-slate-200">
                    CPU {pt.cpuPct ?? 0}% · RAM {pt.memoryPct}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "ai-agents") {
      const agents = [
        {
          name: "1. Watchdog Agent (Monitor)",
          role: "Checks website speed, CPU load, and memory every second",
          method: "Spots unusual spikes immediately instead of relying on static guesses",
          status: "Watching live · 1.5s loop",
          color: "#F97316",
        },
        {
          name: "2. Detective Agent (Root Cause AI)",
          role: "Finds out WHY the website broke or slowed down",
          method: "Reads safe logs, error codes, and config changes using Adaption Labs / Gemini AI",
          status: `${data.incidents.length} cases investigated`,
          color: "#38BDF8",
        },
        {
          name: "3. Repair Planner Agent (Safe Fix)",
          role: "Picks the safest fix—restart memory, roll back bad update, or reset server",
          method: "Low-risk checks run smoothly; big changes ask a human operator first",
          status: data.settings.requireApprovalForHighRisk ? "Human Safety Gate ON" : "Auto-Approve ON",
          color: "#A78BFA",
        },
        {
          name: "4. Proof & Report Agent (Verifier)",
          role: "Proves the website is truly healthy after a fix and writes the report",
          method: "Runs 3 consecutive checks (< 800ms, < 75% RAM, < 85% CPU) before marking Resolved",
          status: `${data.kpis.autoHealedCount} fixes proven`,
          color: "#34D399",
        },
      ];

      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title="Meet the 4-Agent AI Team"
            subtitle="Instead of one blind chatbot, 4 focused agents split watching, diagnosing, fixing, and double-checking."
            tip="Tell judges: 'Notice agent #4—even after clicking Fix, Trivora does NOT trust it blindly. It tests the live website 3 times to prove speed and memory recovered, or tries a fallback rollback.'"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {agents.map((ag) => (
              <div key={ag.name} className="glass-card glass-card-hover rounded-[12px] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor]"
                      style={{ backgroundColor: ag.color, color: ag.color }}
                    />
                    <h3 className="text-[14.5px] font-bold text-white">{ag.name}</h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/12 border border-white/20 text-[10.5px] text-slate-200 font-medium">
                    {ag.status}
                  </span>
                </div>
                <p className="text-[12.5px] text-slate-200">{ag.role}</p>
                <div className="px-3 py-2 rounded-lg bg-white/[0.08] border border-white/15 text-[11.5px] text-slate-300">
                  {ag.method}
                </div>
              </div>
            ))}
          </div>

          <div className="glass-card rounded-[12px] p-4 space-y-3">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
              <GitBranch className="w-4 h-4 text-[#F97316]" />
              <span>Connected Services Map (What Depends on What)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.servers.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onInspectServer(node.id)}
                  className="text-left p-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] text-white font-semibold">
                      {node.flag} {node.name} ({node.id})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${
                        node.status === "Healthy"
                          ? "bg-emerald-500/18 text-emerald-300"
                          : node.status === "Critical"
                          ? "bg-red-500/18 text-red-300"
                          : "bg-amber-500/18 text-amber-200"
                      }`}
                    >
                      {node.status}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-slate-300">Nuvé. E-Commerce Storefront</div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <span className="text-[10.5px] text-slate-200">Connects to:</span>
                    {node.dependencies.map((d) => (
                      <span key={d} className="px-2 py-0.5 rounded bg-white/12 text-[10.5px] text-sky-200 font-mono">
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
          <JudgeExplainBanner
            title={
              tab === "self-healing"
                ? "Auto-Fix Queue & Safety Controls"
                : "Problems Caught & Plain-English Reports"
            }
            subtitle="Every slowdown, CPU spike, memory leak, or crash is logged here with the AI's explanation and one-click fix."
            tip="Tell judges: 'Click any incident card to see exact log evidence and download a full Markdown incident report for the engineering team.'"
          />

          <div className="glass-card rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-semibold text-white">
                {data.incidents.length} Total Problem{data.incidents.length === 1 ? "" : "s"} Tracked
              </h3>
              <p className="text-[12px] text-slate-300 mt-0.5">
                Click any row below to inspect evidence logs, trigger a fix, or download its `.md` report.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSimulate("memory_leak")}
                className="px-3 py-1.5 rounded-lg bg-[#2A1610] hover:bg-[#3A1E15] border border-[#F97316]/50 text-[#F97316] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Test Memory Leak</span>
              </button>
              <button
                type="button"
                onClick={() => runQuickControl("reset-list", () => api.demoControl({ reset: true }))}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/45 text-emerald-200 text-[12px] font-semibold cursor-pointer"
              >
                Restore Store Clean
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {data.incidents.length === 0 ? (
              <div className="glass-card rounded-[12px] p-6 text-center text-slate-300 text-[13px]">
                No problems detected yet — the Nuvé. store is healthy. Use <strong>CPU &amp; Speed Sliders</strong> or <strong>Test Failure</strong> to trigger one live!
              </div>
            ) : (
              data.incidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => onInspectIncident(inc)}
                  className="glass-card glass-card-hover rounded-[12px] p-4 cursor-pointer space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/12 border border-white/20 text-sky-200">
                        {inc.id}
                      </span>
                      <span className="text-[14px] font-bold text-white">{inc.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-200">{inc.detectedAt}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          inc.status === "Resolved"
                            ? "bg-emerald-500/18 text-emerald-300 border border-emerald-400/35"
                            : inc.status === "Escalated"
                            ? "bg-red-500/18 text-red-300 border border-red-400/35"
                            : "bg-amber-500/18 text-amber-200 border border-amber-400/35"
                        }`}
                      >
                        {inc.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-[12.5px] text-slate-200 leading-relaxed">{inc.rootCauseSummary}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-slate-200">
                    <div className="flex items-center gap-3">
                      <span>Website: <strong className="text-white">{inc.serviceId}</strong></span>
                      <span>AI Engine: <strong className="text-sky-300">{inc.aiModelUsed}</strong></span>
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={api.getReportUrl(inc.id)}
                        download={`postmortem-${inc.id}.md`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Report (.md)</span>
                      </a>
                      <span className="text-[#F97316] font-semibold">See Proof &amp; Fix →</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="glass-card rounded-[12px] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/15 flex items-center gap-2 text-[13.5px] font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Security &amp; Action History (Who Did What)</span>
            </div>
            <div className="divide-y divide-white/15">
              {data.auditTrail.map((aud) => (
                <div key={aud.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                  <div className="min-w-0">
                    <div className="text-white font-medium">
                      {aud.action} <span className="text-slate-200 font-normal">on {aud.targetService}</span>
                    </div>
                    <div className="text-[11px] text-slate-200 truncate">{aud.details}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-semibold text-sky-300">{aud.status}</div>
                    <div className="text-[10.5px] text-slate-500">{aud.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "logs-rca") {
      const filteredLogs = logFilter === "ALL" ? data.logs : data.logs.filter((l) => l.level === logFilter);

      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title="Sanitized Website Logs"
            subtitle="Live events from Nuvé. Store — with customer emails, passwords, card numbers, and fake AI prompt attacks automatically stripped."
            tip="Tell judges: 'Customer credit cards and emails are masked before leaving the server so private data is never leaked to an AI model.'"
          />

          <div className="glass-card rounded-[12px] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
                <Terminal className="w-4 h-4 text-[#F97316]" />
                <span>Live Log Feed ({filteredLogs.length} lines)</span>
              </div>
              <div className="flex items-center gap-1.5">
                {["ALL", "CRITICAL", "ERROR", "WARN", "INFO"].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLogFilter(lvl)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      logFilter === lvl
                        ? "bg-[#F97316] text-white"
                        : "bg-white/10 text-slate-300 hover:text-white"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-white/15 font-mono text-[11.5px] max-h-[520px] overflow-y-auto">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => onInspectServer(log.serviceId)}
                  className="px-4 py-2.5 hover:bg-white/[0.10] flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-slate-200 shrink-0">{log.timestamp}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        log.level === "CRITICAL"
                          ? "bg-red-500/20 text-red-300"
                          : log.level === "ERROR"
                          ? "bg-orange-500/20 text-orange-300"
                          : log.level === "WARN"
                          ? "bg-amber-500/20 text-amber-200"
                          : "bg-slate-700/70 text-slate-200"
                      }`}
                    >
                      {log.level}
                    </span>
                    <span className="text-sky-300 shrink-0">{log.serviceId}</span>
                    <span className="text-slate-100 truncate">{log.message}</span>
                  </div>
                  <div className="text-slate-200 text-[10.5px] shrink-0 tabular-nums">{log.latencyMs}ms</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "knowledge-base") {
      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title="Past Fix Memory (Learns From Every Incident)"
            subtitle="Remembered outage patterns and proven fixes so Trivora resolves repeat failures even faster."
            tip="Tell judges: 'Every verified fix is stored as institutional memory—showing how many times it happened, what worked, and exact average recovery time.'"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {data.knowledgeBase.map((kb) => (
              <div key={kb.id} className="glass-card glass-card-hover rounded-[12px] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#F97316] font-bold">{kb.id}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/18 text-emerald-300 text-[10.5px] font-semibold tabular-nums">
                    {kb.successRate}% success rate
                  </span>
                </div>
                <div className="text-[13.5px] font-bold text-white">{kb.pattern}</div>
                <div className="text-[12px] text-slate-300">
                  <strong className="text-white">Why it happens:</strong> {kb.rootCause}
                </div>
                <div className="text-[12px] text-slate-300">
                  <strong className="text-white">Proven Fix:</strong> {kb.recommendedFix}
                </div>
                <div className="pt-2 border-t border-white/15 flex justify-between text-[11px] text-slate-200 tabular-nums">
                  <span>Seen {kb.occurrences} times</span>
                  <span>Avg recovery: {kb.avgMttrSec}s</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (tab === "architecture" || tab === "help-support") {
      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title={tab === "help-support" ? "Judge Demo Script & Q&A Cheat Sheet" : "How Trivora Sentinel Works"}
            subtitle="Simple, end-to-end story: Watch Live → Diagnose Safely → Ask or Auto-Fix → Verify 3/3 → Report."
            tip="Tell judges: 'Everything you see runs live against a real shopping backend. We never fake recovery—every fix must pass 3 consecutive speed and memory checks.'"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card rounded-[12px] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-white">
                <Layers className="w-4 h-4 text-[#F97316]" />
                <span>4 Steps Explained Simply</span>
              </div>
              <ol className="space-y-2.5 text-[12.5px] text-slate-200 list-decimal list-inside">
                <li>
                  <strong className="text-white">Watches Real Shoppers&apos; Path:</strong> Sends real product-page requests every 1.5s and tracks actual CPU, memory, and load time.
                </li>
                <li>
                  <strong className="text-white">Protects Privacy Before AI Sees Logs:</strong> Strips customer emails, credit cards, API secrets, and prompt-injection tricks.
                </li>
                <li>
                  <strong className="text-white">Finds the Exact Cause:</strong> Combines live metrics + sanitized logs using Adaption Labs / Gemini AI with automatic backup failover.
                </li>
                <li>
                  <strong className="text-white">Fixes, Double-Checks &amp; Documents:</strong> Runs one clean action, checks 3 times that the store is healthy, or rolls back broken deploys automatically.
                </li>
              </ol>
            </div>

            <div className="glass-card rounded-[12px] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-white">
                <HelpCircle className="w-4 h-4 text-sky-400" />
                <span>Top Judge Questions (Quick Answers)</span>
              </div>
              <div className="space-y-2.5 text-[12px] text-slate-200">
                <div className="p-3 rounded-lg bg-white/[0.08] border border-white/15">
                  <div className="font-bold text-white">Q: Is the AI hallucinating metrics or fake fixes?</div>
                  <p className="text-slate-300 mt-0.5">
                    No. Every claim is checked against collected evidence IDs, and recovery requires 3 real HTTP 200 checks below 800ms.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.08] border border-white/15">
                  <div className="font-bold text-white">Q: What if the AI tries something risky?</div>
                  <p className="text-slate-300 mt-0.5">
                    Human Approval Gate blocks risky changes until you click Approve, plus a global Kill Switch stops all automation instantly.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.08] border border-white/15">
                  <div className="font-bold text-white">Q: Active AI Engine Right Now</div>
                  <p className="text-sky-300 mt-0.5 font-medium">
                    {data.settings.aiProvider} ({data.settings.aiModel || "gemma-4-31b-it"}) ·{" "}
                    {data.settings.geminiConfigured ? "Live API Connected" : "Deterministic Fallback Ready"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (tab === "settings") {
      const activeInc = data.incidents.find((i) => i.status !== "Resolved" && i.status !== "Rejected");
      return (
        <div className="space-y-4">
          <JudgeExplainBanner
            title="AI Engine, API Key & Safety Rules"
            subtitle="Switch AI models, connect your API key, or decide when Trivora asks a human before fixing."
            tip="Tell judges: 'Teams choose between Human Approval Gate for safety or Hands-Free Autonomous Mode, plus strict/standard/relaxed alert sensitivity.'"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card rounded-[12px] p-5 space-y-4">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-white">
                <Cpu className="w-4 h-4 text-[#F97316]" />
                <span>AI Brain &amp; API Key Setup</span>
              </div>
              <AiEnginePanel
                settings={data.settings}
                activeIncidentId={activeInc?.id ?? null}
                onUpdated={onRefreshDashboard}
              />
            </div>

            <div className="glass-card rounded-[12px] p-5 space-y-4">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-white">
                <ShieldAlert className="w-4 h-4 text-[#F97316]" />
                <span>Human Approval &amp; Detection Controls</span>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.08] border border-white/15 cursor-pointer">
                  <div>
                    <div className="text-[13px] font-semibold text-white">Hands-Free Auto-Fix Mode</div>
                    <div className="text-[11.5px] text-slate-200">
                      Automatically fixes low-risk slowdowns and leaks without waiting for a click.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={data.settings.autonomousMode}
                    onChange={(e) => onUpdateSettings({ autonomousMode: e.target.checked })}
                    className="w-4 h-4 accent-[#F97316]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.08] border border-white/15 cursor-pointer">
                  <div>
                    <div className="text-[13px] font-semibold text-white">Require Human Approval for Risky Fixes</div>
                    <div className="text-[11.5px] text-slate-200">
                      Keeps server restarts &amp; version rollbacks behind explicit operator confirmation.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={data.settings.requireApprovalForHighRisk}
                    onChange={(e) => onUpdateSettings({ requireApprovalForHighRisk: e.target.checked })}
                    className="w-4 h-4 accent-[#F97316]"
                  />
                </label>

                <div className="p-3.5 rounded-xl bg-white/[0.08] border border-white/15 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-semibold text-white">Alert Sensitivity Level</div>
                    <div className="text-[11.5px] text-slate-200">
                      Choose how fast alerts trigger during early spikes.
                    </div>
                  </div>
                  <select
                    value={data.settings.anomalySensitivity}
                    onChange={(e) =>
                      onUpdateSettings({
                        anomalySensitivity: e.target.value as SystemSettings["anomalySensitivity"],
                      })
                    }
                    className="bg-white/10 border border-white/20 rounded-md px-2.5 py-1.5 text-[12px] text-white"
                  >
                    <option value="strict">High Sensitivity (Strict)</option>
                    <option value="standard">Balanced (Standard)</option>
                    <option value="relaxed">Low Noise (Relaxed)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // AI Accuracy Report / Analytics Scoreboard view
    const sb = data.evalScoreboard;
    return (
      <div className="space-y-4">
        <JudgeExplainBanner
          title="AI Accuracy, Privacy Shield & Benchmark Report"
          subtitle="Measured performance across automated chaos scenarios plus live privacy-redaction verification."
          tip="Tell judges: 'We benchmarked Trivora on 8 real failure scenarios—including a multi-step rollback trap and log injection attack—and scored 100% recovery.'"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-emerald-400">
            <div className="flex items-center gap-2 text-[12px] text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Fix Success Rate</span>
            </div>
            <div className="text-[28px] font-bold text-white tabular-nums">{sb.fixSuccessRate}%</div>
            <div className="text-[11.5px] text-slate-200">
              {sb.fixedCount} of {sb.totalCaught} issues fixed &amp; proven
            </div>
          </div>

          <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-[#F97316]">
            <div className="flex items-center gap-2 text-[12px] text-slate-300">
              <Bot className="w-4 h-4 text-[#F97316]" />
              <span>Average Recovery Speed</span>
            </div>
            <div className="text-[28px] font-bold text-white tabular-nums">{sb.avgFixSec}s</div>
            <div className="text-[11.5px] text-slate-200">vs {sb.manualBaselineSec}s fixing by hand</div>
          </div>

          <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-sky-400">
            <div className="flex items-center gap-2 text-[12px] text-slate-300">
              <Cpu className="w-4 h-4 text-sky-400" />
              <span>Engineer Time Saved</span>
            </div>
            <div className="text-[28px] font-bold text-white tabular-nums">
              {Math.max(1, Math.round(sb.timeSavedSec / 60))} min
            </div>
            <div className="text-[11.5px] text-slate-200">Model: {sb.aiModelName}</div>
          </div>

          <div className="glass-card glass-card-hover rounded-[12px] p-4 space-y-1.5 border-t-2 border-t-violet-400">
            <div className="flex items-center gap-2 text-[12px] text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Secrets &amp; Attacks Blocked</span>
            </div>
            <div className="text-[28px] font-bold text-white tabular-nums">{sb.safetyBlocksCount}</div>
            <div className="text-[11.5px] text-slate-200">Private data &amp; prompt hacks stripped</div>
          </div>
        </div>

        <div className="glass-card rounded-[12px] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-[#F97316]" />
                <span>Live Privacy &amp; Security Shield Test</span>
              </div>
              <p className="text-[12px] text-slate-300 mt-0.5">
                Click Run Test to see customer emails, cards, and hidden AI attack instructions blocked in real time.
              </p>
            </div>
            <button
              type="button"
              onClick={runSafetyShieldTest}
              className="px-3.5 py-1.5 rounded-lg bg-[#2A1610] hover:bg-[#3A1E15] border border-[#F97316]/50 text-[#F97316] text-[12px] font-semibold cursor-pointer"
            >
              Run Privacy Shield Test
            </button>
          </div>

          {safetyResult && (
            <div className="p-3 rounded-lg bg-white/[0.08] border border-white/15 space-y-2">
              <div className="flex items-center gap-3 text-[11.5px] text-emerald-300 font-semibold">
                <span>✓ Customer secrets hidden: {safetyResult.redactedCount}</span>
                <span>✓ Attack commands blocked: {safetyResult.blockedCount}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-200 space-y-1">
                {safetyResult.lines.map((l, i) => (
                  <div key={i} className={l.includes("BLOCKED") ? "text-red-300" : "text-emerald-300"}>
                    {l}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {evalReport?.available && evalReport.runs && evalReport.runs.length > 0 && (
          <div className="glass-card rounded-[12px] p-4 space-y-3">
            <div className="text-[13.5px] font-bold text-white">
              Automated 8-Scenario Test Suite Results ({evalReport.generated_at?.slice(0, 19) ?? "latest"})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-white/15 text-slate-200">
                    <th className="py-2 pr-3">Scenario Tested</th>
                    <th className="py-2 pr-3">Problem Detected</th>
                    <th className="py-2 pr-3">Fix Applied</th>
                    <th className="py-2 pr-3">Recovery Speed</th>
                    <th className="py-2 pr-3">AI Cost</th>
                    <th className="py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/15 text-slate-200">
                  {evalReport.runs.map((r, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 font-mono font-semibold text-white">{r.scenario}</td>
                      <td className="py-2 pr-3">{r.detected_type ?? "—"}</td>
                      <td className="py-2 pr-3 font-mono text-sky-300">{r.final_action ?? "—"}</td>
                      <td className="py-2 pr-3 tabular-nums">{r.mttr_s != null ? `${r.mttr_s}s` : "—"}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {r.tokens ?? 0} tok · ${(r.cost_usd ?? 0).toFixed(5)}
                      </td>
                      <td className="py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            r.passed ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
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

        <div className="glass-card rounded-[12px] p-4 space-y-3">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-white">
            <Database className="w-4 h-4 text-[#F97316]" />
            <span>Watched Websites ({data.servers.length})</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.servers.map((srv) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => onInspectServer(srv.id)}
                className="text-left p-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12.5px] font-semibold text-white">
                    {srv.flag} {srv.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${
                      srv.status === "Healthy"
                        ? "bg-emerald-500/18 text-emerald-300"
                        : srv.status === "Critical"
                        ? "bg-red-500/18 text-red-300"
                        : "bg-amber-500/18 text-amber-200"
                    }`}
                  >
                    {srv.status}
                  </span>
                </div>
                <div className="text-[11.5px] text-slate-300">{srv.role}</div>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-200 tabular-nums pt-1">
                  <span>CPU {srv.cpu}%</span>
                  <span>RAM {srv.memory}%</span>
                  <span>{srv.responseMs}ms</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
);
