import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  KeyRound,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { api } from "../api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: "llm" | "local-ops";
  needsApproval?: boolean;
  confirmToken?: string | null;
  suggestedAction?: string | null;
  incidentId?: string | null;
}

interface Props {
  geminiConfigured: boolean;
  onHealIncident: (incidentId: string) => Promise<void>;
  onOpenIncident: (incidentId: string) => void;
  onApiKeySaved: () => Promise<void>;
}

export const TrivoraChat: React.FC<Props> = ({
  geminiConfigured,
  onHealIncident,
  onOpenIncident,
  onApiKeySaved,
}) => {
  const [open, setOpen] = useState<boolean>(false);
  const [showKeyBox, setShowKeyBox] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>("");
  const [baseUrlInput, setBaseUrlInput] = useState<string>("");
  const [modelInput, setModelInput] = useState<string>("gemini-3.5-flash-lite");
  const [savingKey, setSavingKey] = useState<boolean>(false);

  const [input, setInput] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      mode: geminiConfigured ? "llm" : "local-ops",
      text: "Hi! I'm TRIVORA, your AI website assistant watching the Nuvé. store. Ask me if the website is healthy, why it went down, or tell me to fix it anytime.",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    if (!textOverride) setInput("");

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    try {
      const resp = await api.chat(text);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: resp.reply,
          mode: resp.mode,
          needsApproval: resp.needsApproval,
          confirmToken: resp.confirmToken,
          suggestedAction: resp.suggestedAction,
          incidentId: resp.incidentId,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: "TRIVORA could not reach the Sentinel API. Ensure backend (:8000) is running.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setSavingKey(true);
    try {
      await api.saveApiKey({
        apiKey: apiKeyInput.trim(),
        baseUrl: baseUrlInput.trim(),
        model: modelInput.trim() || "gpt-4o-mini",
      });
      setShowKeyBox(false);
      setApiKeyInput("");
      await onApiKeySaved();
      setMessages((prev) => [
        ...prev,
        {
          id: `k-${Date.now()}`,
          role: "assistant",
          mode: "llm",
          text: `API key connected (${modelInput}). TRIVORA LLM reasoning is now active.`,
        },
      ]);
    } finally {
      setSavingKey(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-11 px-3.5 sm:px-4 rounded-full bg-[#141419] hover:bg-[#1B1B22] border border-[#E85D2A]/60 shadow-[0_8px_30px_rgba(232,93,42,0.28)] flex items-center gap-2 sm:gap-2.5 text-[12px] sm:text-[12.5px] font-semibold text-white transition-all cursor-pointer"
        >
          <span className="w-6 h-6 rounded-full bg-[#E85D2A] flex items-center justify-center">
            <Bot className="w-3.5 h-3.5 text-white" />
          </span>
          <span>Ask TRIVORA</span>
          <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-[#24120D] text-[#F97316] text-[10px]">
            AI Agent
          </span>
        </button>
      ) : (
        <div className="w-[calc(100vw-24px)] sm:w-[400px] h-[75vh] sm:h-[520px] max-h-[560px] rounded-[14px] glass-card shadow-[0_20px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-white/[0.08] border-b border-white/15 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[7px] bg-[#E85D2A] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-white flex items-center gap-1.5">
                  <span>TRIVORA</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9.5px] font-medium ${
                      geminiConfigured
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-[#24120D] text-[#F97316] border border-[#5B2516]"
                    }`}
                  >
                    {geminiConfigured ? "LLM Connected" : "API Key Ready"}
                  </span>
                </div>
                <div className="text-[10.5px] text-zinc-400">
                  Autonomous Site Reliability Agent
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowKeyBox((v) => !v)}
                className="p-1.5 rounded-md text-zinc-400 hover:text-[#E85D2A] hover:bg-[#1C1C24] transition-colors cursor-pointer"
                title="Configure TRIVORA API Key"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-[#1C1C24] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Optional API Key Config Drawer */}
          {showKeyBox && (
            <form
              onSubmit={handleSaveKey}
              className="p-3 bg-[#16161C] border-b border-[#24242E] space-y-2 text-[11.5px]"
            >
              <div className="font-medium text-zinc-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#E85D2A]" />
                <span>Connect LLM API Key (OpenAI / Gemini / Groq)</span>
              </div>
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="sk-... or AIza..."
                className="w-full h-8 px-2.5 rounded bg-[#0C0C10] border border-[#262630] text-zinc-100 focus:outline-none focus:border-[#E85D2A]"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  placeholder="Base URL (optional)"
                  className="h-8 px-2.5 rounded bg-[#0C0C10] border border-[#262630] text-zinc-100 focus:outline-none"
                />
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="Model (e.g. gpt-4o-mini)"
                  className="h-8 px-2.5 rounded bg-[#0C0C10] border border-[#262630] text-zinc-100 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowKeyBox(false)}
                  className="px-2.5 py-1 rounded bg-[#1E1E26] text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingKey}
                  className="px-3 py-1 rounded bg-[#E85D2A] text-white font-medium cursor-pointer"
                >
                  {savingKey ? "Saving..." : "Save Key"}
                </button>
              </div>
            </form>
          )}

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-b border-[#1A1A22] flex items-center gap-1.5 overflow-x-auto bg-[#0D0D11]">
            {[
              "Why is Nuvé down?",
              "Show recent logs",
              "Fix the website now",
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="px-2.5 py-1 rounded-full bg-[#17171E] hover:bg-[#202029] border border-[#262632] text-[10.5px] text-zinc-300 whitespace-nowrap cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[86%] rounded-[10px] px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#E85D2A] text-white"
                      : "bg-[#17171D] border border-[#25252F] text-zinc-200"
                  }`}
                >
                  {m.text}
                </div>
                {m.role === "assistant" && m.incidentId && m.needsApproval && m.confirmToken ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (busy || !m.confirmToken) return;
                      setBusy(true);
                      try {
                        const res = await api.chat("confirm fix", true, m.confirmToken);
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: `a-conf-${Date.now()}`,
                            role: "assistant",
                            text: res.reply,
                            mode: res.mode,
                            needsApproval: res.needsApproval,
                            confirmToken: res.confirmToken,
                            suggestedAction: res.suggestedAction,
                            incidentId: res.incidentId,
                          },
                        ]);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="mt-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Approve &amp; Execute</span>
                  </button>
                ) : (
                  m.role === "assistant" &&
                  m.incidentId &&
                  m.suggestedAction === "approve_heal" && (
                    <button
                      type="button"
                      onClick={() => onHealIncident(m.incidentId!)}
                      className="mt-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Zap className="w-3 h-3" />
                      <span>Approve &amp; Heal Nuvé.</span>
                    </button>
                  )
                )}
                {m.role === "assistant" && m.incidentId && m.suggestedAction === "open_rca" && (
                  <button
                    type="button"
                    onClick={() => onOpenIncident(m.incidentId!)}
                    className="mt-1.5 px-2.5 py-1 rounded bg-[#24120D] border border-[#5B2516] text-[#F97316] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>Open Incident RCA</span>
                  </button>
                )}
              </div>
            ))}
            {busy && (
              <div className="text-[11px] text-zinc-500 italic">TRIVORA is analyzing live telemetry...</div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-white/15 bg-white/[0.06] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask or speak to TRIVORA..."
              className="flex-1 h-9 px-3 rounded-[7px] bg-slate-950/55 border border-white/20 text-[12px] text-white placeholder:text-slate-300/70 focus:outline-none focus:border-[#E85D2A]"
            />
            <button
              type="button"
              onClick={() => {
                const SpeechRec =
                  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                if (!SpeechRec || micActive) return;
                const rec = new SpeechRec();
                rec.lang = "en-US";
                rec.interimResults = false;
                rec.onstart = () => setMicActive(true);
                rec.onresult = (ev: any) => {
                  const t = ev?.results?.[0]?.[0]?.transcript;
                  if (t) sendMessage(t);
                };
                rec.onerror = () => setMicActive(false);
                rec.onend = () => setMicActive(false);
                rec.start();
              }}
              title="Speak question to TRIVORA"
              className={`w-9 h-9 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                micActive
                  ? "bg-rose-500/35 border-rose-300 text-white animate-pulse"
                  : "bg-white/12 hover:bg-white/20 border-white/20 text-sky-200"
              }`}
            >
              {micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="w-9 h-9 rounded-[7px] bg-[#E85D2A] hover:bg-[#d65020] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
