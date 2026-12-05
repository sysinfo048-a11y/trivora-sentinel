"""Response models for the Sentinel dashboard.

These mirror `frontend/src/types.ts` exactly. Every value is filled from real
telemetry, the real incident store, or the real runtime settings by
`ui_adapter.py`. No random numbers.
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field


NodeStatus = Literal["Healthy", "Warning", "Critical", "Healing"]
IncidentStatus = Literal[
    "Active",
    "Analyzing",
    "Predicted",
    "Awaiting Approval",
    "Remediating",
    "Verifying",
    "Resolved",
    "Rejected",
    "Escalated",
]
Severity = Literal["Critical", "Warning", "Info"]
RiskLevel = Literal["low", "medium", "high"]


class EvidenceItem(BaseModel):
    id: str
    kind: str
    source: str
    query: str
    observed: str
    created_at: float = 0.0


class ServiceNode(BaseModel):
    id: str
    name: str
    region: str
    regionCode: Literal["SG", "US", "EU", "JP", "IN"]
    flag: str
    role: str
    status: NodeStatus
    cpu: int
    memory: int
    disk: int
    networkMbps: float
    uptime: float
    responseMs: int
    replicas: int = 1
    version: str = "v1.4.0"
    dependencies: list[str] = Field(default_factory=list)
    anomalyScore: float = 0.0
    lastChecked: str = "no sample yet"


class ResponseSeriesPoint(BaseModel):
    label: str
    timestamp: str
    latencyMs: int
    memoryPct: int
    cpuPct: int = 0
    anomaly: bool = False
    anomalyReason: Optional[str] = None


class LogEntry(BaseModel):
    id: str
    timestamp: str
    serviceId: str
    region: str
    level: Literal["INFO", "WARN", "ERROR", "CRITICAL"]
    message: str
    correlationId: str
    latencyMs: int
    anomalyFlag: bool = False


class AgentStep(BaseModel):
    agent: Literal["Monitor Agent", "RCA Investigator", "Remediation Planner", "Verification Agent"]
    status: Literal["completed", "running", "pending", "awaiting_approval"]
    timestamp: str
    summary: str
    evidence: list[str] = Field(default_factory=list)
    confidence: float = 0.0


class RemediationAction(BaseModel):
    id: str
    title: str
    description: str
    command: str
    riskLevel: RiskLevel
    requiresApproval: bool
    estimatedMttrSec: int
    status: Literal["recommended", "approved", "executed", "rolled_back", "failed"] = "recommended"
    executedAt: Optional[str] = None
    executedBy: Optional[str] = None
    outcome: Optional[str] = None


class VerificationCheck(BaseModel):
    name: str
    observed: str
    threshold: str
    passed: bool


class VerificationResult(BaseModel):
    verified: bool
    checkedAt: str
    preActionLatencyMs: int
    postActionLatencyMs: int
    preActionCpu: int
    postActionCpu: int
    preActionMemory: int
    postActionMemory: int
    summary: str
    fallbackSuggested: Optional[str] = None
    checks: list[VerificationCheck] = Field(default_factory=list)
    attempts: int = 1


class Incident(BaseModel):
    id: str
    title: str
    scenario: str
    severity: Severity
    serviceId: str
    region: str
    status: IncidentStatus
    detectedAt: str
    resolvedAt: Optional[str] = None
    detectionMethod: str
    anomalyScore: float
    zScore: float
    rootCauseSummary: str
    aiModelUsed: str
    evidenceLogs: list[str] = Field(default_factory=list)
    affectedDependencies: list[str] = Field(default_factory=list)
    agentPipeline: list[AgentStep] = Field(default_factory=list)
    recommendedActions: list[RemediationAction] = Field(default_factory=list)
    verification: Optional[VerificationResult] = None
    mttrSeconds: Optional[int] = None
    approvalWaitSeconds: Optional[int] = None
    doubleCheckNote: Optional[str] = None
    safetyShield: Optional[dict] = None
    evidenceItems: list[EvidenceItem] = Field(default_factory=list)
    tokensIn: int = 0
    tokensOut: int = 0
    costUsd: float = 0.0
    finalAction: Optional[str] = None
    replayMode: bool = False


class KnowledgeEntry(BaseModel):
    id: str
    pattern: str
    serviceType: str
    rootCause: str
    recommendedFix: str
    successRate: float
    occurrences: int
    avgMttrSec: int
    lastResolved: str


class AuditRecord(BaseModel):
    id: str
    timestamp: str
    actor: str
    action: str
    targetService: str
    incidentId: Optional[str] = None
    riskLevel: RiskLevel
    status: str
    details: str


class MinorAnomaly(BaseModel):
    id: str
    message: str
    serviceId: str
    region: str
    severity: Severity
    timestamp: str


class ResourceUsage(BaseModel):
    cpuLoad: int
    memory: int
    diskIo: int
    networkTx: float


class KpiMetrics(BaseModel):
    activeServers: int
    activeServersDelta: str
    avgCpuLoad: int
    avgCpuDelta: str
    memoryUsage: int
    memoryDelta: str
    networkMbps: float
    networkDelta: str
    globalUptime: float
    mttrAvgSec: int
    autoHealedCount: int
    downtimeAvoidedSec: int = 0
    costPerIncidentUsd: float = 0.0
    manualBaselineSec: int = 1800


class SystemSettings(BaseModel):
    autonomousMode: bool = False
    requireApprovalForHighRisk: bool = True
    anomalySensitivity: Literal["standard", "strict", "relaxed"] = "standard"
    aiProvider: str = "Rule-based RCA"
    aiModel: str = "gemini-3.5-flash-lite"
    aiBaseUrl: str = ""
    geminiConfigured: bool = False


class EvalScoreboard(BaseModel):
    totalCaught: int
    fixedCount: int
    fixSuccessRate: float
    avgFixSec: int
    manualBaselineSec: int
    timeSavedSec: int
    safetyBlocksCount: int
    aiModelName: str


class DashboardSnapshot(BaseModel):
    kpis: KpiMetrics
    responseTimeSeries: list[ResponseSeriesPoint]
    resourceUsage: ResourceUsage
    minorAnomalies: list[MinorAnomaly]
    servers: list[ServiceNode]
    incidents: list[Incident]
    logs: list[LogEntry]
    knowledgeBase: list[KnowledgeEntry]
    auditTrail: list[AuditRecord]
    settings: SystemSettings
    evalScoreboard: EvalScoreboard


class SimulateFailureRequest(BaseModel):
    scenario: Literal[
        "memory_leak",
        "cpu_spike",
        "db_pool_exhaustion",
        "bad_deployment",
        "disk_io_saturation",
    ] = "memory_leak"
    serviceId: Optional[str] = None


class CreateServerRequest(BaseModel):
    id: str
    regionCode: Literal["SG", "US", "EU", "JP"] = "US"
    role: str = "Microservice Worker"


class RemediateRequest(BaseModel):
    actionId: str
    approvedByHuman: bool = False
    simulateFailure: bool = False


class UpdateSettingsRequest(BaseModel):
    autonomousMode: Optional[bool] = None
    requireApprovalForHighRisk: Optional[bool] = None
    anomalySensitivity: Optional[Literal["standard", "strict", "relaxed"]] = None
