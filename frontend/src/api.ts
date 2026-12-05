import axios from "axios";
import type { DashboardSnapshot, Incident, ScenarioType, SystemSettings } from "./types";

const http = axios.create({
  baseURL: "/api",
  timeout: 15000,
});

export const api = {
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
  demoKill: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/kill");
    return data;
  },
  demoRoulette: async (): Promise<{ ok: boolean; selected: string }> => {
    const { data } = await http.post<{ ok: boolean; selected: string }>("/demo/roulette");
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
  getReportUrl: (incidentId: string): string => `/api/incidents/${incidentId}/report`,
  demoReset: async (): Promise<{ ok: boolean }> => {
    const { data } = await http.post<{ ok: boolean }>("/demo/reset");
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
    message: string
  ): Promise<{
    agent: string;
    mode: "llm" | "local-ops";
    reply: string;
    incidentId?: string | null;
    suggestedAction?: string | null;
  }> => {
    const { data } = await http.post("/chat", { message });
    return data;
  },
  saveApiKey: async (payload: {
    apiKey: string;
    baseUrl?: string;
    model?: string;
  }): Promise<{ ok: boolean; configured: boolean; model: string }> => {
    const { data } = await http.post("/settings/apikey", payload);
    return data;
  },
};
