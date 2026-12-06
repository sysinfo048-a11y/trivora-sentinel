import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronsUpDown,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Globe,
  HardDrive,
  HelpCircle,
  Home,
  Layers,
  Menu,
  Mic,
  MicOff,
  Monitor,
  Moon,
  PanelLeft,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { api, getBasicAuth, getDemoToken, setBasicAuth, setDemoToken } from "./api";
import { AiEnginePanel } from "./components/AiEnginePanel";
import { IncidentDrawer } from "./components/IncidentDrawer";
import { OutageAlertModal } from "./components/OutageAlertModal";
import { HomePortalPage, OperatorLoginPage } from "./components/PortalPages";
import { ResourceUsagePanel } from "./components/ResourceUsagePanel";
import { ResponseTimeChart } from "./components/ResponseTimeChart";
import { SecondaryViews } from "./components/SecondaryViews";
import { TrivoraChat } from "./components/TrivoraChat";
import type { DashboardSnapshot, Incident, ScenarioType, ServiceNode, SystemSettings } from "./types";

type NavKey =
  | "dashboard"
  | "servers"
  | "ai-agents"
  | "uptime"
  | "alerts-incidents"
  | "self-healing"
  | "logs-rca"
  | "performance"
  | "analytics"
  | "knowledge-base"
  | "architecture"
  | "help-support"
  | "settings";

const MAIN_NAV: { key: NavKey; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: "dashboard", label: "Live Overview", icon: Home },
  { key: "servers", label: "Watched Website", icon: Server },
  { key: "ai-agents", label: "AI Team (4 Agents)", icon: Bot },
  { key: "uptime", label: "Uptime & Speed", icon: Clock },
  { key: "alerts-incidents", label: "Problems & Alerts", icon: AlertCircle },
  { key: "self-healing", label: "Auto-Fix & Safety", icon: ShieldCheck },
  { key: "logs-rca", label: "Website Logs", icon: FileText },
  { key: "performance", label: "System Speed", icon: TrendingUp },
  { key: "analytics", label: "AI Accuracy Report", icon: BarChart3 },
  { key: "knowledge-base", label: "Past Fix Memory", icon: BookOpen },
];

const SUPPORT_NAV: { key: NavKey; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: "architecture", label: "How It Works", icon: Layers },
  { key: "help-support", label: "Judge Demo Guide", icon: HelpCircle },
  { key: "settings", label: "Settings & AI Key", icon: Settings },
];

const MiniEqualizer: React.FC<{ value: number }> = ({ value }) => {
  const activeBars = Math.max(1, Math.min(5, Math.ceil((value / 100) * 5)));
  const color = value >= 85 ? "#EF4444" : value >= 70 ? "#F59E0B" : "#E85D2A";
  return (
    <div className="inline-flex items-end gap-[2px] h-3 mr-2">
      {[1, 2, 3, 4, 5].map((bar) => (
        <span
          key={bar}
          className="w-[2px] rounded-[1px]"
          style={{
            height: `${4 + bar * 1.6}px`,
            backgroundColor: bar <= activeBars ? color : "#2A2A32",
          }}
        />
      ))}
    </div>
  );
};

export function App() {
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeNav, setActiveNav] = useState<NavKey>("dashboard");
  const [pageView, setPageView] = useState<"home" | "login" | "ops">(() => {
    if (typeof window === "undefined") return "home";
    const p = window.location.pathname.toLowerCase();
    if (p.startsWith("/login")) return "login";
    if (p.startsWith("/dashboard") || p.startsWith("/ops")) return "ops";
    return "home";
  });
  const navigatePage = useCallback((next: "home" | "login" | "ops") => {
    setPageView(next);
    try {
      const targetPath = next === "home" ? "/" : next === "login" ? "/login" : "/dashboard";
      if (window.location.pathname !== targetPath) {
        window.history.replaceState(null, "", targetPath);
      }
    } catch {
      // Ignore history restrictions
    }
  }, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [liveStreaming, setLiveStreaming] = useState<boolean>(true);
  const [colorMode, setColorMode] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("sentinel_color_mode");
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("light-mode", colorMode === "light");
    localStorage.setItem("sentinel_color_mode", colorMode);
  }, [colorMode]);

  const toggleColorMode = () => {
    setColorMode((m) => (m === "dark" ? "light" : "dark"));
  };

  type UiThemeId = "velvet" | "cosmos" | "oceanic" | "obsidian" | "azure" | "solar" | "arctic";
  const UI_THEMES: { id: UiThemeId; label: string; dot: string; tag: string }[] = [
    { id: "velvet", label: "Carbon Sky", dot: "from-blue-400 to-orange-500", tag: "Ember & Navy" },
    { id: "cosmos", label: "Cyber Violet", dot: "from-violet-500 to-cyan-400", tag: "Neon Purple" },
    { id: "oceanic", label: "Emerald Matrix", dot: "from-emerald-400 to-teal-300", tag: "Matrix Mint" },
    { id: "obsidian", label: "Crimson Pulse", dot: "from-rose-500 to-amber-400", tag: "Rose & Amber" },
    { id: "azure", label: "Electric Azure", dot: "from-blue-600 to-cyan-300", tag: "Sapphire Cyan" },
    { id: "solar", label: "Solaris Gold", dot: "from-amber-500 to-yellow-300", tag: "Amber Gold" },
    { id: "arctic", label: "Aurora Mint", dot: "from-cyan-400 to-emerald-400", tag: "Ice Cyan" },
  ];

  const [bgTheme, setBgTheme] = useState<UiThemeId>(() => {
    const saved = localStorage.getItem("sentinel_bg_theme");
    return (UI_THEMES.some((t) => t.id === saved) ? saved : "velvet") as UiThemeId;
  });
  const [showThemeMenu, setShowThemeMenu] = useState<boolean>(false);

  const selectTheme = (id: UiThemeId) => {
    setBgTheme(id);
    localStorage.setItem("sentinel_bg_theme", id);
  };

  const cycleTheme = () => {
    const idx = UI_THEMES.findIndex((t) => t.id === bgTheme);
    const next = UI_THEMES[(idx + 1) % UI_THEMES.length].id;
    selectTheme(next);
  };

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortField, setSortField] = useState<"id" | "cpu" | "memory" | "disk">("id");
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [drawerIncidentId, setDrawerIncidentId] = useState<string | null>(null);
  const [drawerServerId, setDrawerServerId] = useState<string | null>(null);
  const [showSimModal, setShowSimModal] = useState<boolean>(false);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [showPitchGuide, setShowPitchGuide] = useState<boolean>(false);
  const [showStorePreview, setShowStorePreview] = useState<boolean>(false);
  const [storePreviewNonce, setStorePreviewNonce] = useState<number>(1);
  const [showNotifPopover, setShowNotifPopover] = useState<boolean>(false);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [alertOpenNonce, setAlertOpenNonce] = useState<number>(0);
  const [storeUrl, setStoreUrl] = useState<string>(() => (import.meta.env.DEV ? "http://127.0.0.1:8080" : ""));
  const [killSwitch, setKillSwitch] = useState<boolean>(false);
  const [replayMode, setReplayMode] = useState<boolean>(false);
  const [demoTokenInput, setDemoTokenInput] = useState<string>("");
  const [showTokenPrompt, setShowTokenPrompt] = useState<boolean>(false);
  const [needsBasicAuth, setNeedsBasicAuth] = useState<boolean>(false);
  const [basicUser, setBasicUser] = useState<string>("operator");
  const [basicPass, setBasicPass] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [voiceListening, setVoiceListening] = useState<boolean>(false);
  const [voiceSpeak, setVoiceSpeak] = useState<boolean>(true);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const speakOut = useCallback(
    (text: string) => {
      if (!voiceSpeak || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.04;
        u.pitch = 1.0;
        window.speechSynthesis.speak(u);
      } catch {
        // Ignore speech synthesis errors
      }
    },
    [voiceSpeak]
  );

  const handleActionError = useCallback((err: any) => {
    const status = err?.response?.status;
    const detail = err?.response?.data?.detail || err?.message || "Action failed";
    if (status === 401) {
      setShowTokenPrompt(true);
      setActionError("Operator token (X-Demo-Token) is required on this server before fixing.");
      window.setTimeout(() => setActionError(null), 7000);
      return;
    }
    setActionError(String(detail));
    window.setTimeout(() => setActionError(null), 7000);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const snap = await api.getDashboard();
      setData(snap);
      setLoadError(null);
      setNeedsBasicAuth(false);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setNeedsBasicAuth(true);
        setLoadError(status === 403 ? "Invalid operator credentials." : "Operator authentication required.");
      } else {
        setLoadError("Unable to reach Sentinel backend yet — retrying automatically...");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    api
      .getConfig()
      .then((cfg) => {
        if (cfg.storeUrl) setStoreUrl(cfg.storeUrl);
        setKillSwitch(Boolean(cfg.killSwitch));
        setReplayMode(Boolean(cfg.replayMode));
      })
      .catch(() => {});
  }, [loadDashboard]);

  // Real-time SSE telemetry stream (1s server push) with automatic polling fallback
  useEffect(() => {
    if (!liveStreaming) return;
    let es: EventSource | null = null;
    let fallbackTimer: number | null = null;

    const startFallbackPoll = () => {
      if (fallbackTimer !== null) return;
      fallbackTimer = window.setInterval(async () => {
        try {
          const snap = await api.getDashboard();
          setData(snap);
        } catch {
          // Ignore transient poll hiccups
        }
      }, 1500);
    };

    try {
      es = new EventSource("/api/stream");
      es.onmessage = (ev) => {
        try {
          const snap = JSON.parse(ev.data) as DashboardSnapshot;
          setData(snap);
          setLoadError(null);
        } catch {
          // Ignore malformed SSE tick
        }
      };
      es.onerror = () => {
        startFallbackPoll();
      };
    } catch {
      startFallbackPoll();
    }

    return () => {
      es?.close();
      if (fallbackTimer !== null) window.clearInterval(fallbackTimer);
    };
  }, [liveStreaming]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("sentinel-global-search")?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const snap = await api.tick();
      setData(snap);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSimulateLeak = async (scenario: ScenarioType = "memory_leak") => {
    setSimulating(true);
    setActionError(null);
    try {
      const inc = await api.simulateFailure({ scenario });
      await loadDashboard();
      setShowSimModal(false);
      setDrawerIncidentId(inc.id);
      setDrawerServerId(inc.serviceId);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleCrashTargetSite = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoCrash();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleSlowTargetSite = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoSlow();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleStuckTargetSite = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoStuck();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleKillTargetSite = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoKill();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleBadDeployTargetSite = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoBadDeploy();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleResetAll = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoControl({ reset: true });
      await loadDashboard();
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleToggleKillSwitch = async () => {
    try {
      const res = await api.toggleKillSwitch(!killSwitch);
      setKillSwitch(res.killSwitch);
    } catch (err) {
      handleActionError(err);
    }
  };

  const runVoiceTranscript = useCallback(
    async (raw: string) => {
      const cmd = raw.toLowerCase().trim();
      setVoiceStatus(`Heard: "${raw}"`);
      window.setTimeout(() => setVoiceStatus((cur) => (cur === `Heard: "${raw}"` ? null : cur)), 6500);

      if (cmd.includes("fix") || cmd.includes("heal") || cmd.includes("repair")) {
        const activeInc = data?.incidents.find((i) => i.status !== "Resolved" && i.status !== "Rejected");
        if (activeInc) {
          const act =
            activeInc.recommendedActions.find((a) => a.status === "recommended")?.id ??
            activeInc.recommendedActions[0]?.id ??
            "reset_state";
          setVoiceStatus(`Voice Fix: Healing ${activeInc.title}...`);
          speakOut("Fixing Nuvé website now and verifying health.");
          await api.remediateIncident(activeInc.id, { actionId: act, approvedByHuman: true });
          await loadDashboard();
        } else {
          setVoiceStatus("Voice Fix: Restoring store healthy...");
          speakOut("Storefront is healthy. Running clean reset.");
          await api.demoControl({ reset: true });
          await loadDashboard();
        }
        return;
      }
      if (cmd.includes("reset") || cmd.includes("restore") || cmd.includes("clean")) {
        speakOut("Restoring Nuvé storefront to healthy baseline.");
        await api.demoControl({ reset: true });
        await loadDashboard();
        return;
      }
      if (cmd.includes("cpu") || cmd.includes("spike")) {
        speakOut("Spiking storefront CPU to 95 percent.");
        await api.demoControl({ cpu_pct: 95 });
        await loadDashboard();
        return;
      }
      if (cmd.includes("crash") || cmd.includes("take down") || cmd.includes("down")) {
        speakOut("Simulating 503 storefront crash.");
        await api.demoCrash();
        await loadDashboard();
        return;
      }
      if (cmd.includes("slow")) {
        speakOut("Injecting slow website delay.");
        await api.demoSlow();
        await loadDashboard();
        return;
      }
      if (cmd.includes("stuck") || cmd.includes("freeze")) {
        speakOut("Injecting website freeze timeout.");
        await api.demoStuck();
        await loadDashboard();
        return;
      }
      if (cmd.includes("leak") || cmd.includes("memory")) {
        speakOut("Starting gradual memory leak simulation.");
        await api.simulateFailure({ scenario: "memory_leak" });
        await loadDashboard();
        return;
      }
      if (cmd.includes("slider") || cmd.includes("control panel")) {
        speakOut("Opening Judge Telemetry Sliders.");
        window.open("/control", "_blank", "noreferrer");
        return;
      }
      if (cmd.includes("light mode") || cmd.includes("bright")) {
        setColorMode("light");
        speakOut("Switched to Light Mode.");
        return;
      }
      if (cmd.includes("dark mode")) {
        setColorMode("dark");
        speakOut("Switched to Dark Mode.");
        return;
      }
      if (cmd.includes("theme") || cmd.includes("sunset") || cmd.includes("emerald") || cmd.includes("aurora")) {
        cycleTheme();
        speakOut("Switching glass background theme.");
        return;
      }
      if (cmd.includes("alert") || cmd.includes("incident") || cmd.includes("problem")) {
        setActiveNav("alerts-incidents");
        speakOut("Showing problems and alerts.");
        return;
      }
      if (cmd.includes("server") || cmd.includes("website") || cmd.includes("node")) {
        setActiveNav("servers");
        speakOut("Opening watched website node.");
        return;
      }
      if (cmd.includes("agent") || cmd.includes("team")) {
        setActiveNav("ai-agents");
        speakOut("Opening the 4 AI agents view.");
        return;
      }
      if (cmd.includes("guide") || cmd.includes("script") || cmd.includes("pitch")) {
        setShowPitchGuide((v) => !v);
        speakOut("Toggling judge presentation script.");
        return;
      }
      if (cmd.includes("dashboard") || cmd.includes("overview") || cmd.includes("home")) {
        setActiveNav("dashboard");
        speakOut("Returning to live overview.");
        return;
      }

      try {
        const res = await api.chat(raw);
        setVoiceStatus(`TRIVORA: ${res.reply}`);
        speakOut(res.reply);
      } catch {
        speakOut("Could not reach Trivora chat.");
      }
    },
    [data, loadDashboard, speakOut]
  );

  const toggleVoiceControl = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setActionError("Voice control requires Chrome or Edge browser SpeechRecognition support.");
      window.setTimeout(() => setActionError(null), 5000);
      return;
    }
    if (voiceListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        setVoiceListening(true);
        setVoiceStatus('Listening... Try "Fix website", "Spike CPU", "Show alerts", or "Switch theme"');
      };
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          runVoiceTranscript(transcript);
        }
      };
      rec.onerror = (ev: any) => {
        setVoiceListening(false);
        setVoiceStatus(`Voice error: ${ev?.error || "mic unavailable"}`);
      };
      rec.onend = () => {
        setVoiceListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const handleRoulette = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      await api.demoRoulette();
      await loadDashboard();
      setShowSimModal(false);
    } catch (err) {
      handleActionError(err);
    } finally {
      setSimulating(false);
    }
  };

  const handleRemediate = async (
    incidentId: string,
    actionId: string,
    approvedByHuman: boolean
  ) => {
    try {
      await api.remediateIncident(incidentId, { actionId, approvedByHuman });
      await loadDashboard();
    } catch (err) {
      handleActionError(err);
      throw err;
    }
  };

  const handleReject = async (incidentId: string) => {
    try {
      await api.rejectIncident(incidentId);
      await loadDashboard();
    } catch (err) {
      handleActionError(err);
    }
  };

  const handleUpdateSettings = async (patch: Partial<SystemSettings>) => {
    try {
      await api.updateSettings(patch);
      await loadDashboard();
    } catch (err) {
      handleActionError(err);
    }
  };

  const handleExportReport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `project-sentinel-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openServerInspect = (serverId: string) => {
    const activeInc =
      data?.incidents.find((i) => i.serviceId === serverId && i.status !== "Resolved" && i.status !== "Rejected") ||
      data?.incidents.find((i) => i.serviceId === serverId) ||
      null;
    setDrawerServerId(serverId);
    setDrawerIncidentId(activeInc?.id ?? null);
  };

  const openIncidentInspect = (inc: Incident) => {
    setDrawerIncidentId(inc.id);
    setDrawerServerId(inc.serviceId);
  };

  const filteredServers = useMemo(() => {
    if (!data) return [];
    return data.servers
      .filter((s) => (statusFilter === "ALL" ? true : s.status === statusFilter))
      .filter((s) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          s.id.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q) ||
          s.role.toLowerCase().includes(q) ||
          s.status.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const factor = sortAsc ? 1 : -1;
        if (sortField === "id") return a.id.localeCompare(b.id) * factor;
        return (a[sortField] - b[sortField]) * factor;
      });
  }, [data, statusFilter, searchQuery, sortField, sortAsc]);

  const toggleSort = (field: "id" | "cpu" | "memory" | "disk") => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const activeIncidentCount = useMemo(
    () => data?.incidents.filter((i) => i.status !== "Resolved" && i.status !== "Rejected").length ?? 0,
    [data]
  );

  const selectedIncident = useMemo(
    () => data?.incidents.find((i) => i.id === drawerIncidentId) ?? null,
    [data, drawerIncidentId]
  );

  const selectedServer: ServiceNode | null = useMemo(
    () => data?.servers.find((s) => s.id === drawerServerId) ?? null,
    [data, drawerServerId]
  );

  const handleLoginSubmit = async () => {
    setBasicAuth(basicUser, basicPass);
    if (demoTokenInput.trim()) setDemoToken(demoTokenInput.trim());
    setLoading(true);
    await loadDashboard();
    api
      .getConfig()
      .then((cfg) => {
        if (cfg.storeUrl) setStoreUrl(cfg.storeUrl);
        setKillSwitch(Boolean(cfg.killSwitch));
        setReplayMode(Boolean(cfg.replayMode));
        if (cfg.demoAuthRequired && !getDemoToken()) setShowTokenPrompt(true);
      })
      .catch(() => {});
    navigatePage("ops");
  };

  if ((loading || !data) && !needsBasicAuth && pageView === "ops") {
    return (
      <div className="min-h-screen bg-[#09090B] flex flex-col items-center justify-center gap-3 p-6 text-center text-zinc-400 text-sm">
        <div className="w-8 h-8 rounded-full border-2 border-[#E85D2A] border-t-transparent animate-spin" />
        <div>Connecting Project Sentinel to live Nuvé. telemetry...</div>
        {loadError && (
          <div className="space-y-2">
            <div className="text-xs text-amber-400">{loadError}</div>
            <button
              type="button"
              onClick={loadDashboard}
              className="px-3.5 py-1.5 rounded-md bg-[#181820] hover:bg-[#22222C] border border-[#2C2C38] text-xs text-zinc-200 cursor-pointer"
            >
              Retry Now
            </button>
          </div>
        )}
      </div>
    );
  }

  const themeClass = `theme-${bgTheme}`;
  const currentThemeObj = UI_THEMES.find((t) => t.id === bgTheme) ?? UI_THEMES[0];

  return (
    <div className={`relative min-h-screen ${themeClass} text-white flex overflow-x-hidden transition-colors duration-700`}>
      {/* Refined Studio Silk & Blueprint Grid Backside */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 bg-arch-grid" />
        <div
          className={`animate-aura-drift absolute -top-40 left-[12%] w-[620px] h-[340px] rounded-full blur-[130px] ${
            bgTheme === "cosmos"
              ? "bg-violet-500/24"
              : bgTheme === "oceanic"
              ? "bg-emerald-400/22"
              : bgTheme === "obsidian"
              ? "bg-rose-500/22"
              : bgTheme === "azure"
              ? "bg-blue-500/26"
              : bgTheme === "solar"
              ? "bg-amber-400/22"
              : bgTheme === "arctic"
              ? "bg-cyan-400/24"
              : "bg-blue-500/22"
          }`}
        />
        <div
          className={`animate-aura-drift absolute -bottom-44 right-[8%] w-[560px] h-[320px] rounded-full blur-[140px] ${
            bgTheme === "cosmos"
              ? "bg-cyan-400/18"
              : bgTheme === "oceanic"
              ? "bg-teal-400/18"
              : bgTheme === "obsidian"
              ? "bg-amber-400/18"
              : bgTheme === "azure"
              ? "bg-sky-400/20"
              : bgTheme === "solar"
              ? "bg-yellow-400/18"
              : bgTheme === "arctic"
              ? "bg-emerald-400/20"
              : "bg-orange-400/16"
          }`}
          style={{ animationDelay: "-8s" }}
        />
      </div>

      {needsBasicAuth || pageView === "login" ? (
        <OperatorLoginPage
          data={data}
          storeUrl={storeUrl}
          colorMode={colorMode}
          toggleColorMode={toggleColorMode}
          currentTheme={currentThemeObj}
          onOpenThemeMenu={() => setShowThemeMenu((v) => !v)}
          onGoHome={() => navigatePage("home")}
          onGoLogin={() => navigatePage("login")}
          onEnterControlRoom={() => {
            if (!needsBasicAuth && data) navigatePage("ops");
          }}
          basicUser={basicUser}
          setBasicUser={setBasicUser}
          basicPass={basicPass}
          setBasicPass={setBasicPass}
          demoTokenInput={demoTokenInput}
          setDemoTokenInput={setDemoTokenInput}
          needsBasicAuth={needsBasicAuth}
          loadError={loadError}
          hasStoredAuth={Boolean(getBasicAuth())}
          onSubmitCredentials={handleLoginSubmit}
          onContinueDemo={() => navigatePage("ops")}
        />
      ) : pageView === "home" || !data ? (
        <HomePortalPage
          data={data}
          storeUrl={storeUrl}
          colorMode={colorMode}
          toggleColorMode={toggleColorMode}
          currentTheme={currentThemeObj}
          onOpenThemeMenu={() => setShowThemeMenu((v) => !v)}
          onGoHome={() => navigatePage("home")}
          onGoLogin={() => navigatePage("login")}
          onEnterControlRoom={() => navigatePage("ops")}
        />
      ) : (
        <>
      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex bg-black/55 backdrop-blur-sm">
          <aside className="w-[248px] h-full glass-sidebar flex flex-col select-none">
            <div className="h-[52px] px-4 border-b border-[#17171C] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-[6px] bg-[#E85D2A] flex items-center justify-center">
                  <Zap className="w-3.5 h-3.5 text-white fill-white" />
                </div>
                <span className="text-[13.5px] font-semibold text-white">Project Sentinel</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
              <div>
                <div className="px-2 pb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#52525C]">
                  MAIN NAVIGATION
                </div>
                <nav className="space-y-0.5">
                  {MAIN_NAV.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveNav(item.key);
                          setMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium cursor-pointer ${
                          isActive
                            ? "bg-[#17171C] text-white border border-[#25252D]"
                            : "text-[#8A8A96] hover:text-zinc-200"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.key === "alerts-incidents" && activeIncidentCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full bg-[#2B1510] border border-[#5B2516] text-[#F97316] text-[10px]">
                            {activeIncidentCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
              <div>
                <div className="px-2 pb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#52525C]">
                  SUPPORT
                </div>
                <nav className="space-y-0.5">
                  {SUPPORT_NAV.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveNav(item.key);
                          setMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium cursor-pointer ${
                          isActive
                            ? "bg-[#17171C] text-white border border-[#25252D]"
                            : "text-[#8A8A96] hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>
          </aside>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Left Sidebar (Desktop) */}
      <aside
        className={`relative z-10 hidden md:flex ${
          sidebarCollapsed ? "w-[68px]" : "w-[234px]"
        } shrink-0 glass-sidebar flex-col transition-all duration-200 select-none`}
      >
        <div className="h-[54px] px-3.5 border-b border-white/15 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigatePage("home")}
            title="Return to Trivora Sentinel Homepage"
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          >
            <div className="w-7 h-7 rounded-[7px] bg-gradient-to-br from-[#F97316] to-[#E85D2A] flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(249,115,22,0.5)]">
              <Zap className="w-3.5 h-3.5 text-white fill-white" />
            </div>
            {!sidebarCollapsed && (
              <span className="text-[14px] font-bold tracking-tight text-white truncate">
                Trivora Sentinel
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="text-zinc-500 hover:text-zinc-200 p-1 rounded transition-colors cursor-pointer"
            title="Toggle sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 py-3 flex flex-col justify-between">
          <div>
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#52525C]">
                MAIN NAVIGATION
              </div>
            )}
            <nav className="space-y-0.5">
              {MAIN_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveNav(item.key)}
                    className={`relative w-full flex items-center justify-between px-2.5 py-[7px] rounded-[8px] text-[12.5px] font-medium transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-white/15 text-white border border-white/25 shadow-[0_4px_16px_rgba(0,0,0,0.18)]"
                        : "text-slate-200/80 hover:text-white hover:bg-white/10 border border-transparent hover:translate-x-0.5"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-[#E85D2A] shadow-[0_0_8px_#E85D2A]" />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? "text-[#F97316]" : "text-[#71717D]"}`} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed &&
                      item.key === "alerts-incidents" &&
                      activeIncidentCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#2B1510] border border-[#5B2516] text-[#F97316] text-[10px] tabular-nums">
                          {activeIncidentCount}
                        </span>
                      )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-6">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[#52525C]">
                SUPPORT
              </div>
            )}
            <nav className="space-y-0.5">
              {SUPPORT_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveNav(item.key)}
                    className={`relative w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-[8px] text-[12.5px] font-medium transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-white/15 text-white border border-white/25"
                        : "text-slate-200/80 hover:text-white hover:bg-white/10 border border-transparent hover:translate-x-0.5"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-[#E85D2A] shadow-[0_0_8px_#E85D2A]" />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? "text-[#F97316]" : "text-[#71717D]"}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-2.5 border-t border-white/15">
          <button
            type="button"
            onClick={() => setActiveNav("settings")}
            className="w-full p-2 rounded-[9px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-6 h-6 rounded-[5px] bg-[#E85D2A] text-white text-[10.5px] font-bold flex items-center justify-center shrink-0">
                PS
              </div>
              {!sidebarCollapsed && (
                <span className="text-[12.5px] font-medium text-zinc-200 truncate">
                  Sentinel Ops
                </span>
              )}
            </div>
            {!sidebarCollapsed && <ChevronsUpDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="min-h-[54px] px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 sm:gap-3 glass-topbar overflow-x-auto">
          <div className="flex items-center gap-2 flex-1 min-w-[120px]">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden w-8 h-8 rounded-[7px] bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="w-full min-w-[110px] max-w-[230px] h-8 px-2.5 rounded-[8px] bg-white/[0.09] border border-white/20 focus-within:border-white/40 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <input
                id="sentinel-global-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full bg-transparent text-[12px] text-white placeholder:text-slate-300/70 focus:outline-none min-w-0"
              />
              <span className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-white/15 border border-white/20 text-[10px] text-white shrink-0">
                ⌘ K
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
            <button
              type="button"
              onClick={toggleVoiceControl}
              title='Voice Commands ("Fix website", "Spike CPU", "Show alerts", "Restore clean")'
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all cursor-pointer ${
                voiceListening
                  ? "bg-rose-500/30 border-rose-300 text-white animate-pulse shadow-[0_0_16px_rgba(244,63,94,0.45)]"
                  : "bg-white/12 hover:bg-white/22 border-white/25 text-white"
              }`}
            >
              {voiceListening ? <Mic className="w-3.5 h-3.5 text-rose-200" /> : <MicOff className="w-3.5 h-3.5 text-sky-200" />}
              <span className="hidden sm:inline">{voiceListening ? "Listening..." : "Voice"}</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceSpeak((v) => !v)}
              title={voiceSpeak ? "Voice Reply ON (click to mute)" : "Voice Reply Muted (click to unmute)"}
              className="hidden sm:flex w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white items-center justify-center cursor-pointer"
            >
              {voiceSpeak ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-300" />}
            </button>

            <button
              type="button"
              onClick={toggleColorMode}
              title={colorMode === "dark" ? "Switch to Clean Light Mode" : "Switch to Carbon Dark Mode"}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 text-[11px] font-semibold text-white transition-all cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.16)]"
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
              onClick={() => navigatePage("home")}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
              title="Open Homepage"
            >
              <Home className="w-3 h-3" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => navigatePage("login")}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
              title="Open Operator Login Page"
            >
              <span>Login</span>
            </button>

            <button
              type="button"
              onClick={() => setShowThemeMenu((v) => !v)}
              title="Open Full UI Color & Theme Studio (7 Themes)"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 text-[11px] font-semibold text-white transition-all cursor-pointer shadow-[0_2px_12px_rgba(0,0,0,0.2)]"
            >
              <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-r ${currentThemeObj.dot}`} />
              <span>{currentThemeObj.label}</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            <a
              href={storeUrl || "#"}
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/18 border border-white/20 text-[11px] font-medium text-white transition-colors"
            >
              <span>Nuvé. Store</span>
              <ExternalLink className="w-3 h-3 text-[#E85D2A]" />
            </a>

            {replayMode && (
              <span className="px-2 py-1 rounded-md bg-purple-500/15 border border-purple-500/35 text-purple-300 text-[10.5px] font-semibold">
                REPLAY
              </span>
            )}

            <button
              type="button"
              onClick={handleToggleKillSwitch}
              title="Toggle global automation kill switch (SENTINEL_KILL_SWITCH)"
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                killSwitch
                  ? "bg-red-500/25 border-red-400/60 text-red-100"
                  : "bg-white/12 border-white/20 text-slate-100 hover:bg-white/20"
              }`}
            >
              <span>{killSwitch ? "Emergency Stop: ON" : "Safety Lock: Ready"}</span>
            </button>

            <button
              type="button"
              onClick={() => setLiveStreaming((v) => !v)}
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                liveStreaming
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                  : "bg-white/10 border-white/20 text-zinc-400"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  liveStreaming ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
                }`}
              />
              <span>{liveStreaming ? "Watching Live" : "Watch Paused"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotifPopover((v) => !v)}
              className="relative w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Recent Alerts"
            >
              <Bell className="w-4 h-4" />
              {activeIncidentCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F97316] shadow-[0_0_8px_#f97316]" />
              )}
            </button>

            {showNotifPopover && (
              <div className="absolute right-0 top-10 z-40 w-[300px] rounded-[9px] bg-[#131318] border border-[#25252E] shadow-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-[12px] font-semibold text-white">
                  <span>Sentinel Alerts ({activeIncidentCount})</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifPopover(false)}
                    className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {data.incidents.length === 0 ? (
                    <div className="text-[11.5px] text-zinc-500 py-2">No incidents recorded yet.</div>
                  ) : (
                    data.incidents.slice(0, 4).map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => {
                          setShowNotifPopover(false);
                          openIncidentInspect(inc);
                        }}
                        className="w-full text-left p-2 rounded-md bg-[#0E0E12] hover:bg-[#18181F] border border-[#1E1E26] text-[11.5px] cursor-pointer"
                      >
                        <div className="font-medium text-zinc-100 truncate">{inc.title}</div>
                        <div className="text-[10.5px] text-zinc-400 flex justify-between mt-0.5">
                          <span>{inc.serviceId}</span>
                          <span className="text-[#E85D2A]">{inc.status}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {voiceStatus && (
            <div className="glass-card rounded-[10px] px-4 py-2 border-sky-400/50 flex items-center justify-between gap-3 text-[12px] text-white">
              <div className="flex items-center gap-2">
                <Mic className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>{voiceStatus}</span>
              </div>
              <button
                type="button"
                onClick={() => setVoiceStatus(null)}
                className="text-slate-300 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-[22px] font-bold tracking-tight text-white">
                Trivora Sentinel <span className="gradient-flow-text">· Live Control Room</span>
              </h1>
              <p className="text-[12.5px] text-slate-300 mt-0.5">
                Watches the <strong className="text-white">Nuvé. Store</strong> every second · Global Uptime{" "}
                <span className="text-emerald-300 font-semibold tabular-nums">
                  {data.kpis.globalUptime}%
                </span>{" "}
                · Mode:{" "}
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ autonomousMode: !data.settings.autonomousMode })}
                  className="underline decoration-dotted text-sky-300 hover:text-sky-200 cursor-pointer font-medium"
                  title="Click to switch between Human Approval Popup and Hands-Free Auto-Fix"
                >
                  {data.settings.autonomousMode ? "Hands-Free Auto-Fix ON" : "Ask Human Before Fixing"}
                </button>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowStorePreview((v) => !v);
                  setStorePreviewNonce((n) => n + 1);
                }}
                className={`h-8 px-3 rounded-[8px] border text-[12px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  showStorePreview
                    ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.28)]"
                    : "bg-white/10 hover:bg-white/20 border-white/20 text-slate-100"
                }`}
                title="Show live Nuvé. Storefront side-by-side right inside Sentinel for projector demos"
              >
                <Monitor className="w-3.5 h-3.5 text-emerald-300" />
                <span>Live Store Preview</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPitchGuide((v) => !v)}
                className={`h-8 px-3 rounded-[8px] border text-[12px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  showPitchGuide
                    ? "bg-violet-500/25 border-violet-400/60 text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.3)]"
                    : "bg-white/10 hover:bg-white/20 border-white/20 text-violet-200"
                }`}
                title="Show quick step-by-step talking points for explaining to hackathon judges"
              >
                <BookOpen className="w-3.5 h-3.5 text-violet-300" />
                <span>Judge Script</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAiModal(true)}
                className="h-8 px-3 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/20 text-slate-100 text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Choose AI Engine & API Key"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    data.settings.geminiConfigured ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
                  }`}
                />
                <Cpu className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="font-mono text-[11.5px]">
                  {data.settings.aiModel || "gemma-4-31b-it"}
                </span>
              </button>

              <a
                href="/control"
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3 rounded-[8px] bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/50 text-sky-200 text-[12px] font-semibold flex items-center gap-1.5 transition-colors shadow-[0_0_14px_rgba(56,189,248,0.18)]"
                title="Open Judge Telemetry Sliders (CPU / Memory / Speed)"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                <span>CPU &amp; Speed Sliders</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>

              <button
                type="button"
                onClick={() => setShowSimModal(true)}
                className="btn-solid-cta h-8 px-3 rounded-[8px] bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 text-white text-[12px] font-semibold flex items-center gap-1.5 transition-all shadow-[0_0_18px_rgba(249,115,22,0.35)] cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-white" />
                <span>Test Failure</span>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={handleResetAll}
                className="h-8 px-3 rounded-[8px] bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/45 text-emerald-200 text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Reset Storefront back to clean 200 OK baseline"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>Restore Clean</span>
              </button>

              <button
                type="button"
                onClick={handleRefresh}
                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Refresh metrics now"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {showPitchGuide && (
            <div className="glass-card rounded-[12px] p-4 border border-violet-400/45 animate-card-enter space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-bold text-violet-200 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-violet-300" />
                  <span>What to Say to the Judges (4-Step Live Story)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPitchGuide(false)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Hide
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[12px]">
                {[
                  {
                    step: "1. Real Monitoring",
                    text: "This watches a real live e-commerce store every second — checking page load speed, CPU, and memory without touching fake numbers.",
                  },
                  {
                    step: "2. Break It Live",
                    text: "Open 'CPU & Speed Sliders' or click 'Test Failure' to spike CPU above 90%, leak RAM, or crash the store to 503.",
                  },
                  {
                    step: "3. AI Explains & Asks",
                    text: "Trivora spots the problem in seconds, reads sanitized logs (customer PII redacted), predicts or alerts, and pops up one safe Fix button.",
                  },
                  {
                    step: "4. Proof & Report",
                    text: "Click 'Fix & Restore Website Now'. Sentinel fixes the store, proves recovery with 3 checks, and generates a downloadable report.",
                  },
                ].map((card) => (
                  <div key={card.step} className="p-3 rounded-lg glass-inset space-y-1">
                    <div className="font-bold text-white">{card.step}</div>
                    <p className="text-slate-300 text-[11.5px] leading-snug">{card.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div key={activeNav} className="animate-view-enter space-y-4">
          {activeNav !== "dashboard" ? (
            <SecondaryViews
              tab={activeNav}
              data={data}
              onInspectIncident={openIncidentInspect}
              onInspectServer={openServerInspect}
              onSimulate={(s) => handleSimulateLeak(s)}
              onUpdateSettings={handleUpdateSettings}
              onRefreshDashboard={loadDashboard}
            />
          ) : (
            <>
              {/* Unified 2-Column Mission Control Hero Bento */}
              {(() => {
                const liveSrv = data.servers[0];
                const activeInc = data.incidents.find(
                  (i) => i.status !== "Resolved" && i.status !== "Rejected"
                );
                const latestInc = data.incidents[0];
                const st = latestInc?.status;
                const stepIdx = !latestInc
                  ? 0
                  : st === "Resolved"
                  ? 4
                  : st === "Remediating" || st === "Verifying"
                  ? 3
                  : st === "Awaiting Approval"
                  ? 2
                  : 1;
                const hasProblem =
                  !!activeInc ||
                  liveSrv?.status === "Critical" ||
                  liveSrv?.status === "Warning";
                const steps = [
                  { num: 1, title: "1. Watch" },
                  { num: 2, title: "2. Why" },
                  { num: 3, title: "3. Fix" },
                  { num: 4, title: "4. Verify" },
                ];

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    {/* Left Bento: Human Shopper Story + Integrated 4-Step Progress */}
                    <div
                      className={`lg:col-span-7 glass-card rounded-[13px] p-4 flex flex-col justify-between gap-3 border-l-4 ${
                        hasProblem ? "border-l-red-400" : "border-l-emerald-400"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div
                            className={`flex items-center gap-2 text-[12px] font-bold ${
                              hasProblem ? "text-red-300" : "text-emerald-300"
                            }`}
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                hasProblem ? "bg-red-500 animate-ping" : "bg-emerald-400 animate-pulse"
                              }`}
                            />
                            <span>
                              {hasProblem
                                ? `Shoppers Affected: ${activeInc?.title || "Website Slow or Offline"}`
                                : "Nuvé. Shop Is Fast & Healthy for Visitors"}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-slate-100 leading-relaxed">
                            {hasProblem
                              ? activeInc?.rootCauseSummary ||
                                "Visitors are waiting too long or seeing an error right now. Click Fix Website Now to recover cleanly."
                              : `Pages open in ${liveSrv?.responseMs ?? 22} ms, memory is ${liveSrv?.memory ?? 12}%, and CPU is ${liveSrv?.cpu ?? 0}%. Customers can browse and buy smoothly.`}
                          </p>
                        </div>

                        {hasProblem && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAlertOpenNonce((n) => n + 1)}
                              className="h-8 px-3 rounded-lg bg-white/12 hover:bg-white/20 border border-white/25 text-white text-[11.5px] font-medium cursor-pointer"
                            >
                              Details
                            </button>
                            {activeInc && (
                              <button
                                type="button"
                                onClick={() => {
                                  const act =
                                    activeInc.recommendedActions.find((a) => a.status === "recommended")?.id ??
                                    activeInc.recommendedActions[0]?.id ??
                                    "reset_state";
                                  handleRemediate(activeInc.id, act, true);
                                }}
                                className="btn-solid-cta h-8 px-3.5 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:brightness-110 text-white text-[12px] font-semibold shadow-[0_0_20px_rgba(232,93,42,0.45)] cursor-pointer"
                              >
                                Fix Website Now
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Compact 4-Step Recovery Pill Strip */}
                      <div className="grid grid-cols-4 gap-2 pt-1">
                        {steps.map((s) => {
                          const done = stepIdx >= s.num;
                          const active = stepIdx === s.num - 1 && latestInc && st !== "Resolved";
                          return (
                            <div
                              key={s.num}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-all ${
                                done
                                  ? "bg-emerald-400/18 border-emerald-300/45 text-emerald-100"
                                  : active
                                  ? "bg-orange-500/25 border-orange-400/60 text-white animate-pulse"
                                  : "bg-white/[0.06] border-white/15 text-slate-200"
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[9.5px] font-bold flex items-center justify-center shrink-0 ${
                                  done ? "bg-emerald-400 text-slate-950" : active ? "bg-[#F97316] text-white" : "bg-white/15 text-white"
                                }`}
                              >
                                {done ? "✓" : s.num}
                              </span>
                              <span className="truncate">{s.title}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right Bento: 1-Click Judge Demo Launchpad */}
                    <div className="lg:col-span-5 glass-card rounded-[13px] p-4 flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold text-white">Live Judge Demo Triggers</span>
                        <span className="text-[10.5px] text-slate-200">Test any failure in 1 click</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={handleSlowTargetSite}
                          className="px-3 py-2 rounded-lg bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/40 text-amber-100 text-[11.5px] font-semibold text-left cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          ⚡ Make Store Slow
                        </button>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={handleCrashTargetSite}
                          className="px-3 py-2 rounded-lg bg-red-500/18 hover:bg-red-500/28 border border-red-400/40 text-red-100 text-[11.5px] font-semibold text-left cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          🔥 Crash Store (503)
                        </button>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={async () => {
                            setSimulating(true);
                            try {
                              await api.simulateFailure({ scenario: "memory_leak" });
                              await loadDashboard();
                            } finally {
                              setSimulating(false);
                            }
                          }}
                          className="px-3 py-2 rounded-lg bg-orange-500/18 hover:bg-orange-500/28 border border-orange-400/40 text-orange-100 text-[11.5px] font-semibold text-left cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          📈 Memory Leak
                        </button>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={handleRoulette}
                          className="px-3 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/45 text-violet-100 text-[11.5px] font-semibold text-left cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          🎲 Surprise Bug
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={simulating}
                            onClick={handleBadDeployTargetSite}
                            className="text-amber-200 hover:text-white underline decoration-dotted cursor-pointer"
                          >
                            Bad Deploy Trap
                          </button>
                          <span className="text-white/30">·</span>
                          <button
                            type="button"
                            disabled={simulating}
                            onClick={handleStuckTargetSite}
                            className="text-orange-200 hover:text-white underline decoration-dotted cursor-pointer"
                          >
                            504 Freeze
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={handleResetAll}
                          className="text-emerald-300 hover:text-emerald-200 font-semibold cursor-pointer"
                        >
                          ✓ Restore Store Healthy
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Row 1: 4 Vibrant KPI Cards with Live Data Sparklines */}
              {(() => {
                const pts = data.responseTimeSeries.slice(-10);
                const toSpark = (vals: number[], floor = 100) => {
                  if (vals.length < 2) return "M2,16 L25,15 L50,15 L75,14 L98,14";
                  const max = Math.max(floor, ...vals);
                  const min = Math.min(0, ...vals);
                  const span = Math.max(1, max - min);
                  return vals
                    .map((v, i) => {
                      const x = 2 + (i / (vals.length - 1)) * 96;
                      const y = 22 - ((v - min) / span) * 18;
                      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(" ");
                };
                const cpuSpark = toSpark(pts.map((p) => p.cpuPct ?? data.kpis.avgCpuLoad), 100);
                const memSpark = toSpark(pts.map((p) => p.memoryPct), 100);
                const latSpark = toSpark(pts.map((p) => p.latencyMs), 250);
                const cards = [
                  {
                    title: "Shop Online",
                    icon: Server,
                    value: String(data.kpis.activeServers),
                    unit: "Store",
                    footer: `Stay-up rate ${data.kpis.globalUptime}%`,
                    delta: data.servers[0]?.status === "Healthy" ? "Open & Fast" : (data.servers[0]?.status ?? "Checking"),
                    positive: data.servers[0]?.status === "Healthy",
                    accent: "#22C55E",
                    spark: latSpark,
                  },
                  {
                    title: "Server Processor",
                    icon: Cpu,
                    value: `${data.kpis.avgCpuLoad}%`,
                    unit: "",
                    footer: data.kpis.avgCpuLoad >= 80 ? "Working very hard!" : "Calm & normal",
                    delta: data.kpis.avgCpuDelta,
                    positive: data.kpis.avgCpuLoad < 75,
                    accent: "#E85D2A",
                    spark: cpuSpark,
                  },
                  {
                    title: "Server Memory",
                    icon: HardDrive,
                    value: `${data.kpis.memoryUsage}%`,
                    unit: "",
                    footer: data.kpis.memoryUsage >= 75 ? "Running tight on RAM" : "Plenty of room",
                    delta: data.kpis.memoryDelta,
                    positive: data.kpis.memoryUsage < 75,
                    accent: "#38BDF8",
                    spark: memSpark,
                  },
                  {
                    title: "Shopper Load Speed",
                    icon: Wifi,
                    value: String(data.servers[0]?.responseMs ?? 0),
                    unit: "ms",
                    footer: `${data.kpis.networkMbps} Mbps visitor flow`,
                    delta: (data.servers[0]?.responseMs ?? 0) < 800 ? "Fast & Smooth" : "Slow for Users",
                    positive: (data.servers[0]?.responseMs ?? 0) < 800,
                    accent: "#818CF8",
                    spark: latSpark,
                  },
                ];
                return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {cards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="glass-card glass-card-hover rounded-[12px] overflow-hidden flex flex-col justify-between"
                      style={{ borderTop: `2.5px solid ${card.accent}` }}
                    >
                      <div className="p-4 pb-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: `${card.accent}1A`,
                                color: card.accent,
                                border: `1px solid ${card.accent}38`,
                              }}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12px] font-medium text-zinc-300 truncate">
                              {card.title}
                            </span>
                          </div>
                          <svg viewBox="0 0 100 26" className="w-16 h-5 opacity-80">
                            <path
                              d={card.spark}
                              fill="none"
                              stroke={card.accent}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>

                        <div className="mt-3 flex items-baseline gap-2">
                          <span className="text-[28px] font-bold tracking-tight text-white tabular-nums leading-none">
                            {card.value}
                          </span>
                          {card.unit && (
                            <span className="text-[11.5px] text-zinc-400">{card.unit}</span>
                          )}
                        </div>
                      </div>

                      <div className="px-4 py-2 bg-white/[0.08] border-t border-white/15 flex items-center justify-between text-[11px]">
                        <span className="text-slate-200">{card.footer}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-medium tabular-nums ${
                            card.positive
                              ? "bg-emerald-500/12 text-emerald-400 border border-emerald-500/25"
                              : "bg-red-500/12 text-red-400 border border-red-500/25"
                          }`}
                        >
                          {card.delta}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
                );
              })()}

              {/* Human Impact Summary Strip */}
              <div className="glass-card rounded-[11px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-slate-100">
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span>
                    Outage Time Saved:{" "}
                    <strong className="text-emerald-300 font-semibold">
                      {Math.round((data.kpis.downtimeAvoidedSec ?? 0) / 60)}m ({data.kpis.downtimeAvoidedSec ?? 0}s)
                    </strong>{" "}
                    <span className="text-slate-300">
                      (vs waiting {Math.round((data.kpis.manualBaselineSec ?? 1800) / 60)}m manually)
                    </span>
                  </span>
                  <span>
                    AI Cost per Fix:{" "}
                    <strong className="text-sky-300 font-semibold">
                      ${(data.kpis.costPerIncidentUsd ?? 0).toFixed(5)}
                    </strong>
                  </span>
                </div>
                <span className="text-[11px] text-slate-200 tabular-nums">
                  Problems Fixed: <strong className="text-white">{data.kpis.autoHealedCount}</strong> · Avg Fix Speed:{" "}
                  <strong className="text-white">{data.kpis.mttrAvgSec}s</strong>
                </span>
              </div>

              {/* Animated Live System Flow Topology (Judge Visual Highlight) */}
              {(() => {
                const srv = data.servers[0];
                const actInc = data.incidents.find((i) => i.status !== "Resolved" && i.status !== "Rejected");
                const isCrit = srv?.status === "Critical";
                const isWarn = srv?.status === "Warning";
                const isHeal = srv?.status === "Healing";
                const pulseColor = isCrit
                  ? "bg-red-400 shadow-[0_0_10px_#f87171]"
                  : isHeal
                  ? "bg-sky-400 shadow-[0_0_10px_#38bdf8]"
                  : isWarn
                  ? "bg-amber-400 shadow-[0_0_10px_#fbbf24]"
                  : "bg-emerald-400 shadow-[0_0_10px_#34d399]";
                const flowNodes = [
                  {
                    title: "Shopper Traffic",
                    sub: `${srv?.networkMbps ?? 0} Mbps live`,
                    status: "Active",
                    tone: "border-white/25 text-sky-200",
                    onClick: () => {
                      setShowStorePreview(true);
                      setStorePreviewNonce((n) => n + 1);
                    },
                  },
                  {
                    title: "Nuvé. Storefront",
                    sub: `${srv?.responseMs ?? 0} ms · CPU ${srv?.cpu ?? 0}%`,
                    status: srv?.status ?? "Healthy",
                    tone: isCrit
                      ? "border-red-400/60 bg-red-500/15 text-red-200"
                      : isWarn
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-100"
                      : "border-emerald-400/50 bg-emerald-500/12 text-emerald-200",
                    onClick: () => openServerInspect(srv?.id || "nuve-store-01"),
                  },
                  {
                    title: "Trivora AI Brain",
                    sub: data.settings.aiModel || "gemma-4-31b-it",
                    status: actInc ? actInc.status : "Watching 1s",
                    tone: actInc ? "border-orange-400/60 bg-orange-500/15 text-orange-100" : "border-white/25 text-violet-200",
                    onClick: () => (actInc ? openIncidentInspect(actInc) : setActiveNav("ai-agents")),
                  },
                  {
                    title: "Fix & 3x Verify",
                    sub: `${data.kpis.autoHealedCount} verified fixes`,
                    status: isHeal ? "Verifying..." : "Ready",
                    tone: "border-white/25 text-emerald-200",
                    onClick: () => setActiveNav("alerts-incidents"),
                  },
                ];

                return (
                  <div className="glass-card rounded-[12px] p-3.5">
                    <div className="flex items-center justify-between mb-2.5 px-1">
                      <span className="text-[11.5px] font-semibold text-white">
                        Live Autonomous Pipeline Flow <span className="text-slate-300 font-normal ml-1">(click any step to inspect)</span>
                      </span>
                      <span className="text-[11px] text-slate-200 tabular-nums">
                        End-to-end health signal: <strong className="text-white">{srv?.status ?? "Healthy"}</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 items-center gap-2">
                      {flowNodes.map((n, idx) => (
                        <React.Fragment key={n.title}>
                          <button
                            type="button"
                            onClick={n.onClick}
                            className={`text-left px-3 py-2 rounded-lg glass-inset hover:bg-white/15 border transition-all cursor-pointer ${n.tone}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-bold text-white truncate">{n.title}</span>
                              <span className="text-[10px] font-semibold opacity-90 shrink-0">{n.status}</span>
                            </div>
                            <div className="text-[10.5px] text-slate-200 truncate mt-0.5 tabular-nums">{n.sub}</div>
                          </button>
                          {idx < flowNodes.length - 1 && (
                            <div className="hidden lg:block relative h-[2px] bg-white/15 rounded-full overflow-hidden">
                              <span
                                className={`signal-packet absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${pulseColor}`}
                                style={{ animationDelay: `${idx * 0.45}s` }}
                              />
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Optional Live Side-by-Side Storefront Preview for Single-Screen Judge Demos */}
              {showStorePreview && storeUrl && (
                <div className="glass-card rounded-[12px] overflow-hidden animate-card-enter">
                  <div className="px-4 py-2.5 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
                      <span className={`w-2 h-2 rounded-full ${data.servers[0]?.status === "Critical" ? "bg-red-500 animate-ping" : "bg-emerald-400 animate-pulse"}`} />
                      <span>Live Storefront Window ({storeUrl})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStorePreviewNonce((n) => n + 1)}
                        className="px-2.5 py-1 rounded bg-white/12 hover:bg-white/20 border border-white/20 text-[11px] text-white cursor-pointer"
                      >
                        Reload Store View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleCrashTargetSite();
                          window.setTimeout(() => setStorePreviewNonce((n) => n + 1), 1200);
                        }}
                        className="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 border border-red-400/50 text-[11px] text-red-200 font-semibold cursor-pointer"
                      >
                        Crash &amp; Watch Here
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleResetAll();
                          window.setTimeout(() => setStorePreviewNonce((n) => n + 1), 1200);
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[11px] text-emerald-200 font-semibold cursor-pointer"
                      >
                        Restore &amp; Reload
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowStorePreview(false)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-slate-200 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <iframe
                    key={storePreviewNonce}
                    src={storeUrl}
                    title="Live Nuvé Storefront Preview"
                    className="w-full h-[360px] bg-white"
                  />
                </div>
              )}

              {/* Row 2: Response Time Chart + Resource Usage */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-8">
                  <ResponseTimeChart
                    data={data.responseTimeSeries}
                    liveStreaming={liveStreaming}
                    onSelectAnomaly={() => {
                      const topInc = data.incidents[0];
                      if (topInc) openIncidentInspect(topInc);
                    }}
                  />
                </div>
                <div className="lg:col-span-4">
                  <ResourceUsagePanel
                    usage={data.resourceUsage}
                    anomalies={data.minorAnomalies}
                    server={data.servers[0]}
                    onInspectAnomaly={openServerInspect}
                  />
                </div>
              </div>

              {/* Row 3: Server Summary Table */}
              <div className="glass-card rounded-[12px] overflow-hidden">
                <div className="px-4 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-[6px] bg-white/12 border border-white/20 flex items-center justify-center text-white">
                      <Monitor className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[13px] font-semibold text-white">Watched Storefront Node</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="h-7 px-2.5 rounded-[6px] bg-white/10 border border-white/20 text-[11.5px] text-white focus:outline-none cursor-pointer"
                    >
                      <option value="ALL" className="bg-slate-900">Status</option>
                      <option value="Healthy" className="bg-slate-900">Healthy</option>
                      <option value="Warning" className="bg-slate-900">Warning</option>
                      <option value="Critical" className="bg-slate-900">Critical</option>
                      <option value="Healing" className="bg-slate-900">Healing</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => toggleSort("cpu")}
                      className="h-7 px-2.5 rounded-[6px] bg-white/10 hover:bg-white/18 border border-white/20 text-[11.5px] text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Sort</span>
                      <ChevronDown className="w-3 h-3 text-slate-300" />
                    </button>

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="w-7 h-7 rounded-[6px] bg-white/10 hover:bg-white/18 border border-white/20 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                    </button>

                    <button
                      type="button"
                      onClick={handleExportReport}
                      className="w-7 h-7 rounded-[6px] bg-white/10 hover:bg-white/18 border border-white/20 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
                      title="Export JSON report"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Mobile Server Cards */}
                <div className="md:hidden divide-y divide-white/15">
                  {filteredServers.map((srv) => {
                    const isCrit = srv.status === "Critical";
                    const isWarn = srv.status === "Warning";
                    const isHeal = srv.status === "Healing";
                    return (
                      <div
                        key={srv.id}
                        onClick={() => openServerInspect(srv.id)}
                        className="p-4 space-y-3 hover:bg-white/15 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-medium text-[13px] text-zinc-100">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isCrit
                                  ? "bg-red-500 animate-pulse"
                                  : isWarn
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                              }`}
                            />
                            <span>
                              {srv.flag} {srv.name}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-medium border ${
                              isCrit
                                ? "bg-red-500/12 text-red-400 border-red-500/25"
                                : isWarn || isHeal
                                ? "bg-amber-500/12 text-amber-300 border-amber-500/25"
                                : "bg-emerald-500/12 text-emerald-400 border-emerald-500/25"
                            }`}
                          >
                            {srv.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[11.5px] glass-inset p-2.5 rounded-lg">
                          <div>
                            <div className="text-[10px] text-zinc-500">CPU</div>
                            <div className="font-semibold tabular-nums">{srv.cpu}%</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-zinc-500">Mem</div>
                            <div className="font-semibold tabular-nums">{srv.memory}%</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-zinc-500">Latency</div>
                            <div className="font-semibold tabular-nums">{srv.responseMs}ms</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-zinc-500">Net</div>
                            <div className="font-semibold tabular-nums">{srv.networkMbps}M</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/15 text-[11.5px] font-semibold text-slate-200">
                        <th className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSort("id")}
                            className="inline-flex items-center gap-1 hover:text-zinc-200 cursor-pointer"
                          >
                            <span>Server ID</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Region</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">CPU</th>
                        <th className="py-2.5 px-3">Memory</th>
                        <th className="py-2.5 px-3">Disk</th>
                        <th className="py-2.5 px-3">Network</th>
                        <th className="py-2.5 px-3">Latency</th>
                        <th className="py-2.5 px-4 text-right">AI Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/15 text-[12px]">
                      {filteredServers.map((srv) => {
                        const isCrit = srv.status === "Critical";
                        const isWarn = srv.status === "Warning";
                        const isHeal = srv.status === "Healing";
                        return (
                          <tr
                            key={srv.id}
                            onClick={() => openServerInspect(srv.id)}
                            className="hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <td className="py-3 px-4 font-medium text-zinc-200">
                              <div className="flex items-center gap-3">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isCrit
                                      ? "bg-red-500 animate-pulse"
                                      : isWarn
                                      ? "bg-amber-400"
                                      : "bg-emerald-400"
                                  }`}
                                />
                                <span>{srv.name} ({srv.id})</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-zinc-300">
                              <span className="inline-flex items-center gap-1.5">
                                <span>{srv.flag}</span>
                                <span>{srv.regionCode}</span>
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[11px] font-medium border ${
                                  isCrit
                                    ? "bg-red-500/12 text-red-400 border-red-500/25"
                                    : isWarn || isHeal
                                    ? "bg-amber-500/12 text-amber-300 border-amber-500/25"
                                    : "bg-emerald-500/12 text-emerald-400 border-emerald-500/25"
                                }`}
                              >
                                {srv.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-zinc-200 tabular-nums">
                              <MiniEqualizer value={srv.cpu} />
                              {srv.cpu}%
                            </td>
                            <td className="py-3 px-3 text-zinc-200 tabular-nums">
                              <MiniEqualizer value={srv.memory} />
                              {srv.memory}%
                            </td>
                            <td className="py-3 px-3 text-zinc-200 tabular-nums">
                              <MiniEqualizer value={srv.disk} />
                              {srv.disk}%
                            </td>
                            <td className="py-3 px-3 text-white tabular-nums">
                              {srv.networkMbps}{" "}
                              <span className="text-[11px] text-slate-200">Mbps</span>
                            </td>
                            <td className="py-3 px-3 text-white tabular-nums">
                              {srv.responseMs} <span className="text-[11px] text-slate-200">ms</span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openServerInspect(srv.id);
                                }}
                                className={`px-3 py-1 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                                  isCrit || isWarn || isHeal
                                    ? "bg-orange-500/25 text-orange-100 border border-orange-400/60 hover:bg-orange-500/35"
                                    : "bg-white/12 text-white hover:bg-white/22 border border-white/25"
                                }`}
                              >
                                {isCrit || isWarn || isHeal ? "Fix Website" : "Details"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
          </div>
        </main>
      </div>

      {/* Incident & Self-Healing Slide-Over Drawer */}
      <IncidentDrawer
        incident={selectedIncident}
        server={selectedServer}
        requireApprovalForHighRisk={data.settings.requireApprovalForHighRisk}
        onClose={() => {
          setDrawerIncidentId(null);
          setDrawerServerId(null);
        }}
        onRemediate={handleRemediate}
        onReject={handleReject}
        onSimulateForServer={() => handleSimulateLeak("memory_leak")}
      />

      {/* Simulate Failure / Crash Target Website Modal */}
      {showSimModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-[460px] rounded-[12px] bg-[#111115] border border-[#24242D] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E1E26] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#E85D2A]" />
                <h2 className="text-[14px] font-semibold text-white">
                  Fault Injection Console (Nuvé. Store)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSimModal(false)}
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              <p className="text-[12px] text-zinc-400">
                Trigger a live fault on the Nuvé. store to observe detection, AI root-cause analysis, and self-healing recovery:
              </p>

              <button
                type="button"
                disabled={simulating}
                onClick={handleSlowTargetSite}
                className="w-full text-left p-3 rounded-lg bg-[#191610] hover:bg-[#241E14] border border-amber-500/35 transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-amber-300">
                    Make Website Slow (2.4s Page Delay)
                  </span>
                  <Zap className="w-4 h-4 text-amber-300" />
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Shoppers experience sluggish page loading until you fix it.
                </div>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={handleStuckTargetSite}
                className="w-full text-left p-3 rounded-lg bg-[#1D1210] hover:bg-[#291815] border border-orange-500/40 transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-orange-300">
                    Freeze / Stick Website (504 Timeout)
                  </span>
                  <Zap className="w-4 h-4 text-orange-300" />
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Storefront freezes and times out; Alert Screen triggers immediately.
                </div>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={handleCrashTargetSite}
                className="w-full text-left p-3 rounded-lg bg-[#1A0E10] hover:bg-[#241316] border border-[#5B2025] transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-red-300">
                    Take Website Down (503 Offline Error)
                  </span>
                  <Zap className="w-4 h-4 text-red-300" />
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Shows an offline error page to visitors until fixed.
                </div>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={handleKillTargetSite}
                className="w-full text-left p-3 rounded-lg bg-[#1C0D0E] hover:bg-[#271214] border border-[#6E2025] transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-red-400">
                    Kill Website Server Completely
                  </span>
                  <Zap className="w-4 h-4 text-red-400" />
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Stops the server process completely; Sentinel restarts a fresh server for you.
                </div>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={handleBadDeployTargetSite}
                className="w-full text-left p-3 rounded-lg bg-[#1C1410] hover:bg-[#281C16] border border-[#E85D2A]/45 transition-colors cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-amber-200">
                    Bad Deploy (Multi-Step Recovery Trap)
                  </span>
                  <Zap className="w-4 h-4 text-[#E85D2A]" />
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Deploys broken v1.1-slow config (+2000ms); reset fails SLO check and triggers rollback_deploy.
                </div>
              </button>

              <a
                href={storeUrl || "#"}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between p-3 rounded-lg bg-[#141419] hover:bg-[#1A1A21] border border-[#24242E] text-[12px] text-zinc-200 font-medium"
              >
                <span>Open Live Nuvé. Storefront</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#E85D2A]" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Adaptive AI Model & API Key Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-[500px] rounded-[12px] bg-[#111115] border border-[#24242D] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E1E26] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#E85D2A]" />
                <h2 className="text-[14px] font-semibold text-white">
                  Adaptive AI Engine &amp; API Key
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <AiEnginePanel
                settings={data.settings}
                activeIncidentId={
                  data.incidents.find(
                    (i) => i.status !== "Resolved" && i.status !== "Rejected"
                  )?.id ?? null
                }
                onUpdated={loadDashboard}
                onClose={() => setShowAiModal(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Optional Auth Token Gate Modal when server enforces DEMO_TOKEN */}
      {showTokenPrompt && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#111116] border border-[#262630] p-5 space-y-3">
            <div className="text-[14px] font-semibold text-white">Operator Auth Token Required</div>
            <p className="text-[12px] text-zinc-400">
              Enter your operator token to unlock remediation and fault-control actions.
            </p>
            <input
              type="password"
              value={demoTokenInput}
              onChange={(e) => setDemoTokenInput(e.target.value)}
              placeholder="Paste X-Demo-Token..."
              className="w-full px-3 py-2 rounded-md bg-[#09090D] border border-[#282834] text-[12.5px] text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTokenPrompt(false)}
                className="px-3 py-1.5 rounded-md bg-[#181820] text-zinc-300 text-[12px] cursor-pointer"
              >
                Read-only
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoToken(demoTokenInput);
                  setShowTokenPrompt(false);
                }}
                className="px-3 py-1.5 rounded-md bg-[#E85D2A] text-white text-[12px] font-medium cursor-pointer"
              >
                Save Token
              </button>
            </div>
          </div>
        </div>
      )}

      {actionError && (
        <div className="fixed bottom-4 left-4 z-[90] max-w-md px-4 py-3 rounded-lg bg-red-950/95 border border-red-500/50 text-red-100 text-xs shadow-2xl flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-300 hover:text-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Critical Outage Alert Screen when Website is Down */}
      <OutageAlertModal
        incident={
          data.incidents.find(
            (i) => i.severity === "Critical" && i.status !== "Resolved" && i.status !== "Rejected"
          ) ??
          data.incidents.find((i) => i.status !== "Resolved" && i.status !== "Rejected") ??
          null
        }
        incidents={data.incidents}
        server={data.servers[0] ?? null}
        forceOpenKey={alertOpenNonce}
        onHealNow={async (incId) => {
          const targetInc = data.incidents.find((i) => i.id === incId);
          const nextAct =
            targetInc?.recommendedActions.find((a) => a.status === "recommended")?.id ??
            targetInc?.recommendedActions[0]?.id ??
            "reset_state";
          await handleRemediate(incId, nextAct, true);
        }}
        onOpenFullDrawer={openIncidentInspect}
      />

      {/* TRIVORA AI Operations Chatbot Agent (Frontend + API-Key Ready) */}
      <TrivoraChat
        geminiConfigured={data.settings.geminiConfigured}
        onHealIncident={async (incId) => {
          const targetInc = data.incidents.find((i) => i.id === incId);
          const nextAct =
            targetInc?.recommendedActions.find((a) => a.status === "recommended")?.id ??
            targetInc?.recommendedActions[0]?.id ??
            "reset_state";
          await handleRemediate(incId, nextAct, true);
        }}
        onOpenIncident={(incId) => {
          const found = data.incidents.find((i) => i.id === incId);
          if (found) openIncidentInspect(found);
        }}
        onApiKeySaved={loadDashboard}
      />
        </>
      )}

      {showThemeMenu && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setShowThemeMenu(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed top-[58px] right-4 sm:right-24 w-[290px] rounded-[13px] bg-[#111526]/95 backdrop-blur-2xl border border-white/25 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.55)] space-y-2.5 animate-view-enter"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div>
                <div className="text-[12px] font-bold text-white">Full UI Theme Studio</div>
                <div className="text-[10.5px] text-slate-300">Changes cards, glow, buttons &amp; backdrop</div>
              </div>
              <button
                type="button"
                onClick={cycleTheme}
                className="px-2 py-1 rounded-md bg-white/12 hover:bg-white/20 border border-white/20 text-[10.5px] font-semibold text-white cursor-pointer"
              >
                Next ↻
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {UI_THEMES.map((t) => {
                const active = t.id === bgTheme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      selectTheme(t.id);
                    }}
                    className={`w-full px-2.5 py-2 rounded-[9px] border flex items-center justify-between text-left transition-all cursor-pointer ${
                      active
                        ? "bg-white/15 border-white/35 text-white shadow-sm"
                        : "bg-white/[0.04] hover:bg-white/[0.10] border-transparent text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-tr ${t.dot} ring-2 ring-white/25`} />
                      <div>
                        <div className="text-[11.5px] font-semibold leading-tight">{t.label}</div>
                        <div className="text-[10px] text-slate-400">{t.tag}</div>
                      </div>
                    </div>
                    {active && <span className="text-[10px] font-bold ui-accent-text">ACTIVE</span>}
                  </button>
                );
              })}
            </div>

            <div className="pt-1 border-t border-white/15 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300 font-medium">Surface Mode</span>
              <button
                type="button"
                onClick={toggleColorMode}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 text-[11px] font-semibold text-white cursor-pointer"
              >
                {colorMode === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-sky-300" />}
                <span>{colorMode === "dark" ? "Switch to Light" : "Switch to Dark"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
