import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Palette,
  Play,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  UserCheck,
  Zap,
} from "lucide-react";
import type { DashboardSnapshot } from "../types";

export interface ThemeMeta {
  id: string;
  label: string;
  dot: string;
  tag: string;
}

interface SharedNavProps {
  data: DashboardSnapshot | null;
  storeUrl: string;
  colorMode: "dark" | "light";
  toggleColorMode: () => void;
  currentTheme: ThemeMeta;
  onOpenThemeMenu: () => void;
  onGoHome: () => void;
  onGoLogin: () => void;
  onEnterControlRoom: () => void;
  activeView: "home" | "login";
}

const PortalTopBar: React.FC<SharedNavProps> = ({
  storeUrl,
  colorMode,
  toggleColorMode,
  currentTheme,
  onOpenThemeMenu,
  onGoHome,
  onGoLogin,
  onEnterControlRoom,
  activeView,
}) => (
  <header className="sticky top-0 z-30 w-full glass-topbar px-4 sm:px-8 h-[62px] flex items-center justify-between gap-3 transition-all duration-300">
    <button
      type="button"
      onClick={onGoHome}
      className="flex items-center gap-2.5 cursor-pointer group text-left"
    >
      <div className="w-8 h-8 rounded-[8px] bg-[#E85D2A] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
        <Zap className="w-4 h-4 text-white fill-white" />
      </div>
      <div>
        <div className="text-[14.5px] font-bold tracking-tight text-white leading-none">
          Trivora <span className="ui-accent-text">Sentinel</span>
        </div>
        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
          AI Operations Platform
        </div>
      </div>
    </button>

    <nav className="hidden md:flex items-center gap-1.5">
      <button
        type="button"
        onClick={onGoHome}
        className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
          activeView === "home"
            ? "bg-white/15 text-white border border-white/25"
            : "text-slate-300 hover:text-white hover:bg-white/10"
        }`}
      >
        Home
      </button>
      <button
        type="button"
        onClick={onEnterControlRoom}
        className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
      >
        Live Dashboard
      </button>
      <a
        href="/control"
        target="_blank"
        rel="noreferrer"
        className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
      >
        <Sliders className="w-3.5 h-3.5 ui-accent-text" />
        <span>CPU &amp; Speed</span>
      </a>
      {storeUrl && (
        <a
          href={storeUrl}
          target="_blank"
          rel="noreferrer"
          className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
        >
          <span>Nuvé. Store</span>
          <ExternalLink className="w-3 h-3 opacity-75" />
        </a>
      )}
    </nav>

    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onOpenThemeMenu}
        title="Open Full UI Theme Studio"
        className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
      >
        <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-r ${currentTheme.dot}`} />
        <Palette className="w-3 h-3 opacity-80" />
        <span className="hidden lg:inline">{currentTheme.label}</span>
      </button>

      <button
        type="button"
        onClick={toggleColorMode}
        title={colorMode === "dark" ? "Switch to Clean Light Mode" : "Switch to Carbon Dark Mode"}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
      >
        {colorMode === "dark" ? (
          <Sun className="w-3.5 h-3.5 text-amber-300" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-sky-300" />
        )}
        <span className="hidden sm:inline">{colorMode === "dark" ? "Light" : "Dark"}</span>
      </button>

      <button
        type="button"
        onClick={onGoLogin}
        className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-all cursor-pointer ${
          activeView === "login"
            ? "bg-white/18 border-white/35 text-white"
            : "bg-white/10 hover:bg-white/18 border-white/20 text-white"
        }`}
      >
        Operator Login
      </button>

      <button
        type="button"
        onClick={onEnterControlRoom}
        className="btn-solid-cta hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] text-white text-[12px] font-semibold cursor-pointer"
      >
        <span>Control Room</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  </header>
);

export const HomePortalPage: React.FC<Omit<SharedNavProps, "activeView">> = (props) => {
  const { data, storeUrl, onEnterControlRoom, onGoLogin } = props;
  const [selectedIndustry, setSelectedIndustry] = useState<number>(0);
  const liveSrv = data?.servers?.[0];
  const isHealthy = !liveSrv || liveSrv.status === "Healthy";
  const modelName = data?.settings?.aiModel || "gemma-4-31b-it";
  const latency = liveSrv?.responseMs ?? data?.kpis?.avgCpuLoad ?? 0;
  const mem = liveSrv?.memory ?? data?.kpis?.memoryUsage ?? 0;
  const cpu = liveSrv?.cpu ?? data?.kpis?.avgCpuLoad ?? 0;

  const REAL_WORLD_CASES = [
    {
      tab: "E-Commerce & Flash Sales",
      audience: "Online Store Founders, Retail Startups & Shoppers",
      beforeProblem:
        "During a flash sale, a bad config release slows /api/products to 2,000ms while /health still returns 200 OK.",
      oldSolutionFail:
        "Legacy pingers (UptimeRobot/Kubernetes liveness) stay green—or blindly restart containers again and again without reverting the broken deploy config.",
      sentinelFix:
        "Detects real catalog latency in ~3s, runs safe Step 1 reset, catches that verification still fails, pauses for human approval, rolls back deploy.json to v1.0, and verifies 3 consecutive checks.",
    },
    {
      tab: "SaaS & FinTech APIs",
      audience: "Seed/Series-A Engineering Teams Without 24/7 SREs",
      beforeProblem:
        "A hidden session-cache memory leak slowly pushes container RSS above 80% until worker processes freeze (504) or crash (503).",
      oldSolutionFail:
        "On-call developers wake up late, grep noisy logs containing customer emails/API keys, and lose 30+ minutes guessing which deployment broke.",
      sentinelFix:
        "Predicts exhaustion 5 minutes early via MAD trend slope, masks PII/secrets & prompt injections in sanitizer.py, cites ev-* proof IDs via Gemma 4, and logs every approval.",
    },
    {
      tab: "EdTech & Exam Portals",
      audience: "Universities, Assessment Platforms & Students",
      beforeProblem:
        "Thousands of students log in at exam start, saturating CPU above 90% and freezing question-bank endpoints mid-test.",
      oldSolutionFail:
        "Simple threshold alerts spam false alarms on 1-second spikes or fail silently while students hit timeout screens.",
      sentinelFix:
        "EWMA smoothing + MAD Z-scores separate genuine sustained saturation from short bursts, stabilize runtime state safely, and confirm recovery across 3 straight probes.",
    },
    {
      tab: "Healthcare & Booking",
      audience: "Clinics, Telehealth Apps & Patients",
      beforeProblem:
        "Sensitive patient logs mix with infrastructure errors; an unguarded AI bot reading raw logs risks leaking data or running unsafe commands.",
      oldSolutionFail:
        "Teams ban AI automation completely due to hallucination risks, leaving staff to resolve downtime manually.",
      sentinelFix:
        "Redacts emails/tokens/cards before LLM calls, allows only 4 safe actions behind human click confirmation + Kill Switch, and runs offline rule fallback if APIs drop.",
    },
  ];
  const activeCase = REAL_WORLD_CASES[selectedIndustry];

  return (
    <div className="relative z-10 w-full flex-1 min-w-0 min-h-screen flex flex-col">
      <PortalTopBar {...props} activeView="home" />

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-10 animate-view-enter">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5 animate-float-reveal">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>LIVE MONITORING · 1.5s POLLING · {modelName.toUpperCase()}</span>
            </div>

            <h1 className="font-display text-[36px] sm:text-[52px] font-bold tracking-tight leading-[1.06] text-white">
              Autonomous Website Doctor.{" "}
              <span className="gradient-flow-text block mt-1.5">Detect. Diagnose. Recover.</span>
            </h1>

            <p className="text-[14.5px] sm:text-[16px] text-slate-200 leading-relaxed max-w-[620px]">
              Trivora Sentinel continuously probes your live{" "}
              <strong className="text-white">Nuvé. Storefront</strong>, catches hidden slowdowns and
              memory leaks using <strong className="text-white">EWMA &amp; MAD statistics</strong>,
              proves root causes with database evidence IDs, and executes safe fixes behind{" "}
              <strong className="text-white">human approval</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterControlRoom}
                className="btn-solid-cta btn-shine-wrap px-5 py-3 rounded-xl bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 hover:-translate-y-0.5 text-white text-[13.5px] font-bold flex items-center gap-2 cursor-pointer transition-all duration-300"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Launch Live Control Room</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onGoLogin}
                className="px-5 py-3 rounded-xl glass-card glass-card-hover card-lift-hover text-[13.5px] font-semibold text-white flex items-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4 ui-accent-text" />
                <span>Operator Sign In</span>
              </button>

              <a
                href="/control"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/18 hover:-translate-y-0.5 border border-white/20 text-[13px] font-semibold text-white flex items-center gap-1.5 transition-all duration-300"
              >
                <Sliders className="w-4 h-4 ui-accent-text" />
                <span>CPU &amp; Speed Sliders</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-[12px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>8 / 8 Eval Scenarios Passed</span>
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>9.0s Median Recovery</span>
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>3x Consecutive SLO Verify</span>
              </span>
            </div>
          </div>

          {/* Right Live Telemetry Preview Card */}
          <div className="lg:col-span-5 animate-float-reveal" style={{ animationDelay: "120ms" }}>
            <div className="glass-card card-lift-hover rounded-[16px] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="relative w-8 h-8 rounded-lg bg-sky-400/20 border border-sky-400/40 flex items-center justify-center">
                    <Activity className="w-4 h-4 text-sky-300 animate-pulse" />
                  </div>
                  <div>
                    <div className="text-[13px] font-bold text-white font-display">Live Storefront Pulse</div>
                    <div className="text-[10.5px] font-mono text-slate-400">
                      nuve-store-01 · {data ? "Streaming 1.5s" : "Connecting..."}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                    isHealthy
                      ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-300"
                      : "bg-red-500/20 border-red-400/45 text-red-300"
                  }`}
                >
                  {liveSrv?.status || "Healthy"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="glass-inset rounded-xl p-3">
                  <div className="text-[10px] font-mono text-slate-400">PAGE SPEED</div>
                  <div className="text-[20px] font-bold text-white tabular-nums mt-1 font-display">
                    {liveSrv ? `${latency}ms` : "—"}
                  </div>
                </div>
                <div className="glass-inset rounded-xl p-3">
                  <div className="text-[10px] font-mono text-slate-400">CPU LOAD</div>
                  <div className="text-[20px] font-bold ui-accent-text tabular-nums mt-1 font-display">
                    {liveSrv ? `${cpu}%` : "—"}
                  </div>
                </div>
                <div className="glass-inset rounded-xl p-3">
                  <div className="text-[10px] font-mono text-slate-400">MEMORY</div>
                  <div className="text-[20px] font-bold text-sky-300 tabular-nums mt-1 font-display">
                    {liveSrv ? `${mem}%` : "—"}
                  </div>
                </div>
              </div>

              <div className="glass-inset rounded-xl p-3.5 space-y-2.5 relative overflow-hidden">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white">Closed Self-Healing Pipeline</span>
                  <span className="font-mono text-emerald-300 text-[10px]">● ARMED</span>
                </div>
                <div className="relative h-1 rounded-full bg-white/10 overflow-hidden">
                  <span className="signal-packet absolute top-0 h-full w-10 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent" />
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-mono">
                  {["1. Probe", "2. EWMA", "3. Gemma 4", "4. Approve", "5. Verify"].map((step) => (
                    <div
                      key={step}
                      className="px-1 py-1.5 rounded-md bg-white/10 border border-white/15 text-slate-200 truncate"
                    >
                      {step}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {storeUrl ? (
                  <a
                    href={storeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11.5px] font-semibold text-sky-300 hover:underline flex items-center gap-1"
                  >
                    <span>Visit Nuvé. Shop</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-[11.5px] text-slate-400">Target: Nuvé. Shop</span>
                )}
                <button
                  type="button"
                  onClick={onEnterControlRoom}
                  className="text-[11.5px] font-bold ui-accent-text hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Inspect Telemetry</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Pillars */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: <Activity className="w-4 h-4 text-sky-300" />,
              title: "Probe-First Monitoring",
              desc: "Measures real /api/products load speed and psutil RSS/CPU every 1.5s — catches slow updates even when /health says 200.",
            },
            {
              icon: <Cpu className="w-4 h-4 ui-accent-text" />,
              title: "EWMA & MAD Math",
              desc: "Filters 1-second noise while isolating real latency spikes, sustained CPU saturation, and 5-minute memory exhaustion warnings.",
            },
            {
              icon: <Sparkles className="w-4 h-4 text-violet-300" />,
              title: "Evidence-Bound AI",
              desc: "Sanitizes PII & prompt injections before calling Gemma 4 (with Gemini & rule fallbacks), citing stored ev-* records.",
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-emerald-300" />,
              title: "Human Gate & 3x Verify",
              desc: "Executes only 4 allowlisted actions with a Kill Switch, detects failed Step 1 fixes, and verifies 3 consecutive checks.",
            },
          ].map((card, idx) => (
            <div
              key={card.title}
              className="glass-card glass-card-hover card-lift-hover animate-float-reveal rounded-[14px] p-4 space-y-2.5"
              style={{ animationDelay: `${160 + idx * 70}ms` }}
            >
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                {card.icon}
              </div>
              <h3 className="font-display text-[14.5px] font-bold text-white">{card.title}</h3>
              <p className="text-[12px] text-slate-300 leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </section>

        {/* Real-World Problem vs Old Solutions & Beneficiaries Explorer */}
        <section
          className="glass-card animate-float-reveal rounded-[16px] p-5 sm:p-6 space-y-5"
          style={{ animationDelay: "360ms" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
            <div>
              <div className="text-[11px] font-mono font-bold ui-accent-text uppercase tracking-wider">
                REAL-WORLD IMPACT &amp; INDUSTRY USE CASES
              </div>
              <h2 className="font-display text-[20px] sm:text-[22px] font-bold text-white mt-0.5">
                What Problem It Solves, Why Old Tools Failed &amp; Who Benefits
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {REAL_WORLD_CASES.map((item, idx) => (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => setSelectedIndustry(idx)}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-all cursor-pointer ${
                    selectedIndustry === idx
                      ? "btn-solid-cta bg-gradient-to-r from-[#E85D2A] to-[#F97316] border-transparent text-white"
                      : "bg-white/10 hover:bg-white/18 border-white/15 text-slate-200"
                  }`}
                >
                  {item.tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="glass-inset rounded-xl p-4 space-y-2 border-l-4 border-l-red-400">
              <div className="text-[10.5px] font-mono font-bold text-red-300 uppercase">
                1. The Real-World Problem
              </div>
              <p className="text-[12.5px] text-slate-200 leading-relaxed">{activeCase.beforeProblem}</p>
            </div>

            <div className="glass-inset rounded-xl p-4 space-y-2 border-l-4 border-l-amber-400">
              <div className="text-[10.5px] font-mono font-bold text-amber-300 uppercase">
                2. Why Old Solutions Failed
              </div>
              <p className="text-[12.5px] text-slate-200 leading-relaxed">{activeCase.oldSolutionFail}</p>
            </div>

            <div className="glass-inset rounded-xl p-4 space-y-2 border-l-4 border-l-emerald-400">
              <div className="text-[10.5px] font-mono font-bold text-emerald-300 uppercase">
                3. How Trivora Sentinel Solves It
              </div>
              <p className="text-[12.5px] text-slate-200 leading-relaxed">{activeCase.sentinelFix}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px]">
            <div className="text-slate-300">
              <strong className="ui-accent-text">Who Benefits Most:</strong>{" "}
              <span className="text-white font-medium">{activeCase.audience}</span>
            </div>
            {data && (
              <div className="font-mono text-[11px] text-slate-300">
                Live Tracked: <strong className="text-emerald-300">{data.kpis.autoHealedCount}</strong> fixes ·{" "}
                <strong className="text-sky-300">{Math.round((data.kpis.downtimeAvoidedSec ?? 0) / 60)}m</strong> downtime saved
              </div>
            )}
          </div>
        </section>

        {/* Team Phoenix Footer Strip */}
        <section
          className="glass-card animate-float-reveal rounded-[14px] px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          style={{ animationDelay: "420ms" }}
        >
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <span className="px-2.5 py-1 rounded-full bg-white/12 border border-white/20 font-mono font-bold ui-accent-text">
              TEAM PHOENIX
            </span>
            <span className="text-slate-200">
              Lead: <strong className="text-white">Jairam CM</strong> · Members:{" "}
              <strong className="text-white">Nakkeeran K</strong>,{" "}
              <strong className="text-white">Kaushik Prakash</strong>
            </span>
          </div>
          <a
            href="https://github.com/sysinfo048-a11y/trivora-sentinel"
            target="_blank"
            rel="noreferrer"
            className="text-[11.5px] font-mono text-slate-300 hover:text-white flex items-center gap-1"
          >
            <span>github.com/sysinfo048-a11y/trivora-sentinel</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </section>
      </main>
    </div>
  );
};

interface LoginProps extends Omit<SharedNavProps, "activeView"> {
  basicUser: string;
  setBasicUser: (v: string) => void;
  basicPass: string;
  setBasicPass: (v: string) => void;
  demoTokenInput: string;
  setDemoTokenInput: (v: string) => void;
  needsBasicAuth: boolean;
  loadError: string | null;
  hasStoredAuth: boolean;
  onSubmitCredentials: () => Promise<void>;
  onContinueDemo: () => void;
}

export const OperatorLoginPage: React.FC<LoginProps> = ({
  basicUser,
  setBasicUser,
  basicPass,
  setBasicPass,
  demoTokenInput,
  setDemoTokenInput,
  needsBasicAuth,
  loadError,
  hasStoredAuth,
  onSubmitCredentials,
  onContinueDemo,
  ...navProps
}) => {
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmitCredentials();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 w-full flex-1 min-w-0 min-h-screen flex flex-col">
      <PortalTopBar {...navProps} activeView="login" />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 py-8 sm:py-12 flex items-center justify-center animate-view-enter">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* Left Security Briefing Card */}
          <div className="lg:col-span-5 glass-card card-lift-hover animate-float-reveal rounded-[16px] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[10.5px] font-mono font-bold ui-accent-text">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>ZERO-TRUST CONTROL ACCESS</span>
              </span>

              <h2 className="text-[24px] font-extrabold text-white leading-tight">
                Operator &amp; Judge Access Portal
              </h2>

              <p className="text-[12.5px] text-slate-300 leading-relaxed">
                Authenticate with your operator credentials to unlock protected remediation,
                settings, and simulation routes—or enter immediately in open hackathon demo mode.
              </p>

              <div className="space-y-2.5 pt-1">
                {[
                  {
                    icon: <Lock className="w-3.5 h-3.5 ui-accent-text" />,
                    title: "Human Approval Safety Gate",
                    sub: "Medium/high-risk rollbacks pause until signed in",
                  },
                  {
                    icon: <KeyRound className="w-3.5 h-3.5 text-sky-300" />,
                    title: "Single-Use HMAC Chat Tokens",
                    sub: "Mutating commands verified by X-Demo-Token & audit log",
                  },
                  {
                    icon: <UserCheck className="w-3.5 h-3.5 text-emerald-300" />,
                    title: "PII & Prompt-Injection Shield",
                    sub: "Logs scrubbed clean before reaching Gemma 4 or Gemini",
                  },
                ].map((item) => (
                  <div key={item.title} className="glass-inset rounded-xl p-3 flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">{item.icon}</div>
                    <div>
                      <div className="text-[12px] font-semibold text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-400">{item.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-400 border-t border-white/15 pt-3 flex items-center justify-between">
              <span>TEAM PHOENIX</span>
              <span className="text-emerald-300">● SENTINEL SECURED</span>
            </div>
          </div>

          {/* Right Glass Sign-In Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 glass-card card-lift-hover animate-float-reveal rounded-[16px] p-6 sm:p-8 flex flex-col justify-between gap-5 shadow-2xl"
            style={{ animationDelay: "100ms" }}
          >
            <div className="space-y-4">
              <div>
                <h1 className="text-[22px] font-bold text-white">Sign In to Trivora Sentinel</h1>
                <p className="text-[12.5px] text-slate-300 mt-1">
                  {needsBasicAuth
                    ? "This server requires DASH_USER / DASH_PASS operator credentials."
                    : "Optional operator login — or use 1-Click Judge Access below."}
                </p>
              </div>

              {loadError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[12px]">
                  {loadError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-slate-200">
                  Operator Username <span className="text-slate-400 font-normal">(DASH_USER)</span>
                </label>
                <input
                  type="text"
                  value={basicUser}
                  onChange={(e) => setBasicUser(e.target.value)}
                  placeholder="operator"
                  required={needsBasicAuth}
                  className="w-full h-10 px-3.5 rounded-xl glass-inset text-[13px] text-white focus:outline-none focus:border-[#E85D2A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-slate-200">
                  Operator Password <span className="text-slate-400 font-normal">(DASH_PASS)</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={basicPass}
                    onChange={(e) => setBasicPass(e.target.value)}
                    placeholder={needsBasicAuth ? "Enter DASH_PASS" : "Leave blank for open demo"}
                    required={needsBasicAuth}
                    className="w-full h-10 pl-3.5 pr-10 rounded-xl glass-inset text-[13px] text-white focus:outline-none focus:border-[#E85D2A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label={showPass ? "Hide password" : "Show password"}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-slate-200">
                  Control Token <span className="text-slate-400 font-normal">(X-Demo-Token, optional)</span>
                </label>
                <input
                  type="password"
                  value={demoTokenInput}
                  onChange={(e) => setDemoTokenInput(e.target.value)}
                  placeholder="Optional token for fault simulation & approval routes"
                  className="w-full h-10 px-3.5 rounded-xl glass-inset text-[13px] text-white focus:outline-none focus:border-[#E85D2A]"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="btn-solid-cta btn-shine-wrap w-full h-11 rounded-xl bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 hover:-translate-y-0.5 text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all duration-300"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? "Signing In..." : "Sign In to Control Plane"}</span>
              </button>

              {!needsBasicAuth && (
                <button
                  type="button"
                  onClick={onContinueDemo}
                  className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-[12.5px] font-semibold text-white flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <span>Continue Directly as Judge / Open Demo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {hasStoredAuth && (
                <div className="text-[11px] text-slate-400 text-center">
                  Stored browser credentials will update on sign in.
                </div>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
