import axios from "axios";
import type { DashboardSnapshot, Incident, ScenarioType, SystemSettings } from "./types";

const http = axios.create({
  baseURL: "/api",
  timeout: 15000,
});

export const DEMO_TOKEN_STORAGE_KEY = "sentinel_demo_token";
export const BASIC_AUTH_STORAGE_KEY = "sentinel_basic_auth";

export function getDemoToken(): string {
  return (
    localStorage.getItem(DEMO_TOKEN_STORAGE_KEY) ||
    sessionStorage.getItem(DEMO_TOKEN_STORAGE_KEY) ||
    (import.meta.env.VITE_DEMO_TOKEN as string | undefined) ||
    ""
  );
}

export function setDemoToken(tok: string): void {
  if (tok.trim()) {
    localStorage.setItem(DEMO_TOKEN_STORAGE_KEY, tok.trim());
    sessionStorage.setItem(DEMO_TOKEN_STORAGE_KEY, tok.trim());
  } else {
    localStorage.removeItem(DEMO_TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(DEMO_TOKEN_STORAGE_KEY);
  }
}

export function getBasicAuth(): string {
  return localStorage.getItem(BASIC_AUTH_STORAGE_KEY) || sessionStorage.getItem(BASIC_AUTH_STORAGE_KEY) || "";
}

export function setBasicAuth(user: string, pass: string): void {
  if (user.trim() && pass) {
    const encoded = btoa(`${user.trim()}:${pass}`);
    localStorage.setItem(BASIC_AUTH_STORAGE_KEY, encoded);
    sessionStorage.setItem(BASIC_AUTH_STORAGE_KEY, encoded);
  } else {
    localStorage.removeItem(BASIC_AUTH_STORAGE_KEY);
    sessionStorage.removeItem(BASIC_AUTH_STORAGE_KEY);
  }
}

http.interceptors.request.use((cfg) => {
  const tok = getDemoToken();
  if (tok) {
    cfg.headers["X-Demo-Token"] = tok;
  }
  const basic = getBasicAuth();
  if (basic) {
    cfg.headers["Authorization"] = `Basic ${basic}`;
  }
  return cfg;
});

export const api = {
  getConfig: async (): Promise<{
    storeUrl: string;
    demoAuthRequired: boolean;
    killSwitch: boolean;
    replayMode: boolean;
    region: string;
  }> => {
    const { data } = await http.get("/config");
    return data;
  },
  getDashboard: async (): Promise<DashboardSnapshot> => {
    const { data } = await http.get<DashboardSnapshot>("/dashboard");
    return data;
  },
  tick: async (): Promise<DashboardSnapshot> => {
    const { data } = await http.post<DashboardSnapshot>("/tick");
    return data;
  },
  simulateFailure: async (payload: {
    scenario: ScenarioType;
    serviceId?: string;
  }): Promise<Incident> => {
    const { data } = await http.post<Incident>("/incidents/simulate", payload);
    return data;
  },
  demoCrash: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/crash");
    return data;
  },
  demoSlow: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/slow");
    return data;
  },
  demoStuck: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/stuck");
    return data;
  },
  demoBadDeploy: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/bad-deploy");
    return data;
  },
  demoRollback: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/rollback");
    return data;
  },
  demoLogInjection: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/log-injection");
    return data;
  },
  demoKill: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/kill");
    return data;
  },
  demoRoulette: async (): Promise<{ ok: boolean; selected: string }> => {
    const { data } = await http.post<{ ok: boolean; selected: string }>("/demo/roulette");
    return data;
  },
  demoReset: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/reset");
    return data;
  },
  demoControl: async (payload: {
    cpu_pct?: number;
    mem_pct?: number;
    latency_ms?: number;
    crashed?: boolean;
    stuck?: boolean;
    slow?: boolean;
    leak?: boolean;
    bad_deploy?: boolean;
    auto_fault?: boolean;
    reset?: boolean;
  }): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/control", payload);
    return data;
  },
  demoSafetyTest: async (): Promise<{
    lines: string[];
    redactedCount: number;
    blockedCount: number;
    blockedSamples: string[];
  }> => {
    const { data } = await http.post("/demo/safety-test");
    return data;
  },
  toggleKillSwitch: async (enabled: boolean): Promise<{ ok: boolean; killSwitch: boolean }> => {
    const { data } = await http.post("/admin/kill-switch", { enabled });
    return data;
  },
  getReportUrl: (incidentId: string): string => `/api/incidents/${incidentId}/postmortem`,
  getEvalReport: async (): Promise<Record<string, unknown>> => {
    const { data } = await http.get("/eval/report");
    return data;
  },
  remediateIncident: async (
    incidentId: string,
    payload: { actionId: string; approvedByHuman: boolean }
  ): Promise<Incident> => {
    const { data } = await http.post<Incident>(`/incidents/${incidentId}/remediate`, payload);
    return data;
  },
  rejectIncident: async (incidentId: string): Promise<Incident> => {
    const { data } = await http.post<Incident>(`/incidents/${incidentId}/reject`);
    return data;
  },
  updateSettings: async (payload: Partial<SystemSettings>): Promise<SystemSettings> => {
    const { data } = await http.patch<SystemSettings>("/settings", payload);
    return data;
  },
  chat: async (
    message: string,
    confirm = false,
    confirmToken = ""
  ): Promise<{
    agent: string;
    mode: "llm" | "local-ops";
    reply: string;
    incidentId?: string | null;
    needsApproval?: boolean;
    confirmToken?: string | null;
    suggestedAction?: string | null;
  }> => {
    const { data } = await http.post("/chat", { message, confirm, confirmToken });
    return data;
  },
  reanalyzeIncident: async (incidentId: string): Promise<Incident> => {
    const { data } = await http.post<Incident>(`/incidents/${incidentId}/reanalyze`);
    return data;
  },
  getSimilarIncidents: async (
    incidentId: string
  ): Promise<{ count: number; lastFinalAction?: string | null; medianMttrSec?: number | null }> => {
    const { data } = await http.get(`/incidents/${incidentId}/similar`);
    return data;
  },
  saveApiKey: async (payload: {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
  }): Promise<{ ok: boolean; configured: boolean; model: string; baseUrl?: string }> => {
    const { data } = await http.post("/settings/apikey", payload);
    return data;
  },
};
