import React, { useEffect, useState } from "react";
import { CheckCircle2, Cpu, KeyRound, RefreshCw, Sparkles } from "lucide-react";
import { api } from "../api";
import type { SystemSettings } from "../types";

interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  models: string[];
}

const PROVIDERS: ProviderPreset[] = [
  {
    id: "adaption",
    label: "Adaption Labs (Primary)",
    baseUrl: "https://api.prod.adaptionlabs.ai/api/v1",
    models: [
      "gemma-4-31b-it",
      "deepseek-v4-flash",
      "qwen3.5-397b",
      "glm-5.3-flash",
      "qwen3.8-27b",
      "gemma-4-26b-a4b-it",
    ],
  },
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    models: ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-pro"],
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"],
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
  },
];

function detectProvider(baseUrl: string): string {
  const lower = (baseUrl || "").toLowerCase();
  if (lower.includes("googleapis.com")) return "gemini";
  if (lower.includes("openai.com")) return "openai";
  if (lower.includes("groq.com")) return "groq";
  return "adaption";
}

interface Props {
  settings: SystemSettings;
  activeIncidentId?: string | null;
  onUpdated: () => Promise<void>;
  onClose?: () => void;
}

export const AiEnginePanel: React.FC<Props> = ({
  settings,
  activeIncidentId,
  onUpdated,
  onClose,
}) => {
  const [providerId, setProviderId] = useState<string>(() =>
    detectProvider(settings.aiBaseUrl || "")
  );
  const [model, setModel] = useState<string>(settings.aiModel || "gemma-4-31b-it");
  const [apiKey, setApiKey] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [reanalyzing, setReanalyzing] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setProviderId(detectProvider(settings.aiBaseUrl || ""));
    if (settings.aiModel) setModel(settings.aiModel);
  }, [settings.aiBaseUrl, settings.aiModel]);

  const activePreset = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0];

  const handleSelectProvider = (p: ProviderPreset) => {
    setProviderId(p.id);
    setModel(p.models[0]);
    setNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() && !settings.geminiConfigured) {
      setNotice({ ok: false, text: "Enter an API key to activate live LLM analysis." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.saveApiKey({
        apiKey: apiKey.trim(),
        baseUrl: activePreset.baseUrl,
        model: model.trim() || activePreset.models[0],
      });
      setApiKey("");
      await onUpdated();
      setNotice({
        ok: true,
        text: `Active LLM switched to ${res.model} (${activePreset.label}).`,
      });
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setNotice({ ok: false, text: msg || "Failed to update AI provider configuration." });
    } finally {
      setSaving(false);
    }
  };

  const handleReanalyze = async () => {
    if (!activeIncidentId) return;
    setReanalyzing(true);
    setNotice(null);
    try {
      await api.reanalyzeIncident(activeIncidentId);
      await onUpdated();
      setNotice({
        ok: true,
        text: `Re-analyzed incident ${activeIncidentId} using ${model}.`,
      });
    } catch {
      setNotice({ ok: false, text: "Could not re-analyze incident right now." });
    } finally {
      setReanalyzing(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#0D0D11] border border-[#22222C]">
        <div className="flex items-center gap-2 text-[12px]">
          <Cpu className="w-4 h-4 text-[#E85D2A]" />
          <span className="text-zinc-400">Active Model:</span>
          <strong className="text-white font-mono">{settings.aiModel || "gemma-4-31b-it"}</strong>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
            settings.geminiConfigured
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
              : "bg-amber-500/15 text-amber-300 border-amber-500/35"
          }`}
        >
          {settings.geminiConfigured ? "API Key Connected" : "API Key Required"}
        </span>
      </div>

      {/* Provider Presets */}
      <div className="space-y-1.5">
        <label className="text-[11.5px] font-medium text-zinc-400">LLM Provider</label>
        <div className="grid grid-cols-2 gap-2">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectProvider(p)}
              className={`px-3 py-2 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer text-left ${
                providerId === p.id
                  ? "bg-[#24120D] border-[#E85D2A] text-white"
                  : "bg-[#121217] border-[#24242E] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Model Preset + Custom Input */}
      <div className="space-y-1.5">
        <label className="text-[11.5px] font-medium text-zinc-400">
          Analysis Model (used for Root-Cause Diagnosis &amp; Ops Chat)
        </label>
        <div className="flex flex-wrap gap-1.5 pb-1">
          {activePreset.models.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModel(m)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                model === m
                  ? "bg-[#E85D2A]/20 border-[#E85D2A] text-[#F97316]"
                  : "bg-[#14141A] border-[#262632] text-zinc-300 hover:border-zinc-500"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="Model ID (e.g. gemma-4-31b-it)"
          className="w-full h-9 px-3 rounded-lg bg-[#0B0B0F] border border-[#262632] text-[12.5px] font-mono text-white focus:outline-none focus:border-[#E85D2A]"
        />
      </div>

      {/* Adaptive API Key Input */}
      <div className="space-y-1.5">
        <label className="text-[11.5px] font-medium text-zinc-400 flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-[#E85D2A]" />
          <span>API Key</span>
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={
            providerId === "adaption" || providerId === "gemini"
              ? "Server key ready — leave blank to switch immediately, or paste new key"
              : "Paste API key (sk-...)"
          }
          className="w-full h-9 px-3 rounded-lg bg-[#0B0B0F] border border-[#262632] text-[12.5px] text-white focus:outline-none focus:border-[#E85D2A]"
        />
      </div>

      {notice && (
        <div
          className={`p-2.5 rounded-lg border text-[12px] flex items-center gap-2 ${
            notice.ok
              ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
              : "bg-red-500/10 border-red-500/35 text-red-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {activeIncidentId ? (
          <button
            type="button"
            disabled={reanalyzing}
            onClick={handleReanalyze}
            className="px-3 py-2 rounded-lg bg-[#181822] hover:bg-[#222230] border border-[#2C2C3A] text-[12px] font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#38BDF8] ${reanalyzing ? "animate-spin" : ""}`} />
            <span>{reanalyzing ? "Analyzing..." : "Re-Analyze Active Incident"}</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg bg-[#17171F] text-zinc-300 text-[12px] cursor-pointer"
            >
              Close
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#E85D2A] to-[#F97316] hover:from-[#d65020] hover:to-[#ea670c] text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{saving ? "Applying..." : "Apply AI Engine"}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
