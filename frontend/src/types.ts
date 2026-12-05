export type NodeStatus = "Healthy" | "Warning" | "Critical" | "Healing";
export type Severity = "Critical" | "Warning" | "Info";
export type RiskLevel = "low" | "medium" | "high";

export interface ServiceNode {
  id: string;
  name: string;
  region: string;
  regionCode: "SG" | "US" | "EU" | "JP" | "IN";
  flag: string;
  role: string;
  status: NodeStatus;
  cpu: number;
  memory: number;
  disk: number;
  networkMbps: number;
  uptime: number;
  responseMs: number;
  replicas: number;
  version: string;
  dependencies: string[];
  anomalyScore: number;
  lastChecked: string;
}

export interface ResponseSeriesPoint {
  label: string;
  timestamp: string;
  latencyMs: number;
  memoryPct: number;
  cpuPct?: number;
  anomaly: boolean;
  anomalyReason?: string | null;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  serviceId: string;
  region: string;
  level: "INFO" | "WARN" | "ERROR" | "CRITICAL";
  message: string;
  correlationId: string;
  latencyMs: number;
  anomalyFlag: boolean;
}

export interface AgentStep {
  agent: "Monitor Agent" | "RCA Investigator" | "Remediation Planner" | "Verification Agent";
  status: "completed" | "running" | "pending" | "awaiting_approval";
  timestamp: string;
  summary: string;
  evidence: string[];
  confidence: number;
}

export interface RemediationAction {
  id: string;
  title: string;
  description: string;
  command: string;
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  estimatedMttrSec: number;
  status: "recommended" | "approved" | "executed" | "rolled_back" | "failed";
  executedAt?: string | null;
  executedBy?: string | null;
  outcome?: string | null;
}

export interface VerificationCheck {
  name: string;
  observed: string;
  threshold: string;
  passed: boolean;
}

export interface VerificationResult {
  verified: boolean;
  checkedAt: string;
  preActionLatencyMs: number;
  postActionLatencyMs: number;
  preActionCpu: number;
  postActionCpu: number;
  preActionMemory: number;
  postActionMemory: number;
  summary: string;
  fallbackSuggested?: string | null;
  checks?: VerificationCheck[];
  attempts?: number;
}

export interface Incident {
  id: string;
  title: string;
  scenario: string;
  severity: Severity;
  serviceId: string;
  region: string;
  status:
    | "Active"
    | "Analyzing"
    | "Predicted"
    | "Awaiting Approval"
    | "Remediating"
    | "Verifying"
    | "Resolved"
    | "Rejected"
    | "Escalated";
  detectedAt: string;
  resolvedAt?: string | null;
  detectionMethod: string;
  anomalyScore: number;
  zScore: number;
  rootCauseSummary: string;
  aiModelUsed: string;
  evidenceLogs: string[];
  affectedDependencies: string[];
  agentPipeline: AgentStep[];
  recommendedActions: RemediationAction[];
  verification?: VerificationResult | null;
  mttrSeconds?: number | null;
  approvalWaitSeconds?: number | null;
  doubleCheckNote?: string | null;
  safetyShield?: { redactedCount?: number; blockedCount?: number } | null;
  evidenceItems?: { id: string; kind: string; source: string; query: string; observed: string; created_at: number }[];
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  finalAction?: string | null;
  replayMode?: boolean;
}

export interface KnowledgeEntry {
  id: string;
  pattern: string;
  serviceType: string;
  rootCause: string;
  recommendedFix: string;
  successRate: number;
  occurrences: number;
  avgMttrSec: number;
  lastResolved: string;
}

export interface AuditRecord {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetService: string;
  incidentId?: string | null;
  riskLevel: RiskLevel;
  status: string;
  details: string;
}

export interface MinorAnomaly {
  id: string;
  message: string;
  serviceId: string;
  region: string;
  severity: Severity;
  timestamp: string;
}

export interface ResourceUsage {
  cpuLoad: number;
  memory: number;
  diskIo: number;
  networkTx: number;
}

export interface KpiMetrics {
  activeServers: number;
  activeServersDelta: string;
  avgCpuLoad: number;
  avgCpuDelta: string;
  memoryUsage: number;
  memoryDelta: string;
  networkMbps: number;
  networkDelta: string;
  globalUptime: number;
  mttrAvgSec: number;
  autoHealedCount: number;
  downtimeAvoidedSec?: number;
  costPerIncidentUsd?: number;
  manualBaselineSec?: number;
}

export interface SystemSettings {
  autonomousMode: boolean;
  requireApprovalForHighRisk: boolean;
  anomalySensitivity: "standard" | "strict" | "relaxed";
  aiProvider: string;
  aiModel?: string;
  aiBaseUrl?: string;
  geminiConfigured: boolean;
}

export interface EvalScoreboard {
  totalCaught: number;
  fixedCount: number;
  fixSuccessRate: number;
  avgFixSec: number;
  manualBaselineSec: number;
  timeSavedSec: number;
  safetyBlocksCount: number;
  aiModelName: string;
}

export interface DashboardSnapshot {
  kpis: KpiMetrics;
  responseTimeSeries: ResponseSeriesPoint[];
  resourceUsage: ResourceUsage;
  minorAnomalies: MinorAnomaly[];
  servers: ServiceNode[];
  incidents: Incident[];
  logs: LogEntry[];
  knowledgeBase: KnowledgeEntry[];
  auditTrail: AuditRecord[];
  settings: SystemSettings;
  evalScoreboard: EvalScoreboard;
}

export type ScenarioType = "memory_leak";
