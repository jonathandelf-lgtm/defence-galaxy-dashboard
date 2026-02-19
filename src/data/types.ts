// ============================================================
// DEFENCE GALAXY DASHBOARD — Complete TypeScript Type System
// ============================================================

export type RAGStatus = 'GREEN' | 'AMBER' | 'RED'
export type Percentile = 50 | 80 | 90
export type ViewMode = 'past' | 'present' | 'future'

// ------------------------------------------------------------
// PROJECTS
// ------------------------------------------------------------
export interface Project {
  id: string
  shortName: string
  fullName: string
  programmeId: string
  strategicObjectiveId: string
  category: string           // 'Cat A' | 'Cat B' | 'Cat C'
  cadmidPhase: string        // 'Concept' | 'Assessment' | 'Demonstration' | 'Manufacture' | 'In-Service'
  contractType: string       // 'CPIF' | 'CPFF' | 'FFP' | etc
  ragOverall: RAGStatus
  ragCost: RAGStatus
  ragSchedule: RAGStatus
  ragPerformance: RAGStatus
  ragPreviousOverall: RAGStatus
  budget: number             // £M
  cpi: number
  spi: number
  slippageDays: number
  nextGateway: string
  nextGatewayDate: string
  gatewayRating: RAGStatus
  sro: string                // Senior Responsible Owner
  projectManager: string
  primeContractor: string
  supplierId: string
  isFlagship: boolean
  trlCurrent: number
  trlTarget: number
  description: string
}

// ------------------------------------------------------------
// PROGRAMMES
// ------------------------------------------------------------
export interface Programme {
  id: string
  title: string
  strategicObjectiveId: string
  projectCount: number
  totalBudgetM: number
  ragStatus: RAGStatus
  seniorResponsibleOwner: string
  programmeDirector: string
  cadmidPhase: string
}

// ------------------------------------------------------------
// STRATEGIC OBJECTIVES
// ------------------------------------------------------------
export interface StrategicObjective {
  id: string
  title: string
  description: string
  projectCount: number
  totalBudgetM: number
  targetBenefit: string
  benefitConfidence: number
  leadIndicator: string
  lagIndicator: string
  ragStatus: RAGStatus
  seniorResponsibleOwner: string
}

// ------------------------------------------------------------
// FINANCIALS
// ------------------------------------------------------------
export interface Financial {
  projectId: string
  budgetAtCompletion: number
  plannedValue: number
  earnedValue: number
  actualCost: number
  cpi: number
  spi: number
  varianceAtCompletion: number
  estimateAtCompletion: number
  estimateToComplete: number
  contingencyBudget: number
  contingencyUsed: number
  contingencyRemaining: number
  monthlyBudgetProfile: number[]
  monthlyActualProfile: number[]
  monthlyForecastProfile: number[]
  narrative: string
}

// ------------------------------------------------------------
// FORECASTS
// ------------------------------------------------------------
export interface ForecastPoint {
  month: string
  p50: number
  p80: number
  p90: number
}

export interface RagForecastPoint {
  month: string
  p50: RAGStatus
  p80: RAGStatus
  p90: RAGStatus
}

export interface MonteCarloData {
  cpi: { p50: number; p80: number; p90: number }
  cost: { budget: number; p50: number; p80: number; p90: number; overrunP50: number; overrunP80: number; overrunP90: number }
  slipMonths: { p50: number; p80: number; p90: number }
}

export interface PatternScores {
  STEADY_GREEN: number
  GRADUAL_DECLINE: number
  SUDDEN_SHOCK: number
  RECOVERY: number
  VOLATILITY: number
  CHRONIC_AMBER: number
  CATASTROPHIC: number
  LATE_STAGE_SLIP: number
  EARLY_RECOVERY: number
}

export type ArchetypeName = keyof PatternScores

export interface PatternMatch {
  bestMatch: ArchetypeName
  bestSimilarity: number
  scores: PatternScores
}

export interface ForecastAlert {
  type: string
  message: string
  severity: string
}

export interface ProjectForecast {
  projectId: string
  shortName: string
  budget: number
  currentCpi: number
  currentSpi: number
  currentRag: RAGStatus
  currentSlip: number
  pattern: ArchetypeName
  cpiLinSlope: number
  cpiLinR2: number
  monthsToRedThreshold: number | null
  forecastCpi: ForecastPoint[]
  forecastSpi: ForecastPoint[]
  forecastSlip: ForecastPoint[]
  forecastCred: ForecastPoint[]
  ragForecast: RagForecastPoint[]
  monteCarlo: MonteCarloData
  patternMatch: PatternMatch
  alerts: ForecastAlert[]
}

export interface PortfolioForecastMonth {
  month: string
  greenCount: number
  amberCount: number
  redCount: number
  greenPct?: number
  amberPct?: number
  redPct?: number
  cpiMean?: number
  spiMean?: number
  totalEac?: number
  totalEacP80?: number
  totalEacP90?: number
}

export interface ForecastsFile {
  meta: {
    generatedAt: string
    historicalMonths: number
    forecastMonths: number
    forecastLabels: string[]
    t0: string
    projectCount: number
    alertCounts: { critical: number; warning: number; advisory: number; total: number }
  }
  portfolio: {
    baseCase: PortfolioForecastMonth[]
    stressed?: PortfolioForecastMonth[]
    scenarioB?: PortfolioForecastMonth[]
    scenarioC?: PortfolioForecastMonth[]
  }
  projects: Record<string, ProjectForecast>
}

// ------------------------------------------------------------
// MILESTONES
// ------------------------------------------------------------
export interface Milestone {
  id: string
  projectId: string
  title: string
  milestoneType: string     // 'MILESTONE' | 'REVIEW' | 'GATE' | 'TEST' | 'DELIVERY'
  baselineDate: string
  forecastDate: string
  slippageDays: number
  status: string            // 'On Track' | 'At Risk' | 'Missed'
  isCriticalPath: boolean
  description: string
}

// ------------------------------------------------------------
// RISKS
// ------------------------------------------------------------
export interface Risk {
  id: string
  projectId: string
  title: string
  category: string
  probability: number       // 1-5
  impact: number            // 1-5
  preScore: number
  postScore: number
  quantifiedCostMinM: number
  quantifiedCostLikelyM: number
  quantifiedCostMaxM: number
  status: string            // 'Open' | 'Monitoring' | 'Closed'
  trend: string             // 'INCREASING' | 'DECREASING' | 'STABLE'
  owner: string
  description: string
  ragRating: string         // 'High' | 'Medium' | 'Low'
  response: string          // 'Mitigate' | 'Accept' | 'Transfer' | 'Avoid'
  proximity: string         // 'Near-term' | 'Medium-term' | 'Long-term'
}

// ------------------------------------------------------------
// SUPPLIERS
// ------------------------------------------------------------
export interface SupplierPerformance {
  supplierId: string
  reportingPeriod: string
  deliveryOnTime: number
  qualityScore: number
  defectRate: number
  responsiveness: number
  ragOverall: RAGStatus
}

export interface Supplier {
  id: string
  name: string
  type: string
  country: string
  projectCount: number
  financialHealthScore: number
  creditRating: string
  revenueGrowth: number
  operatingMargin: number
  debtToEquity: number
  keyPersonnelRisk: string   // 'LOW' | 'MEDIUM' | 'HIGH'
  geopoliticalRiskFactors: string[]
  geopoliticalRiskScore: number
  ragOverall: RAGStatus
  financialAlert?: string | null
  geopoliticalAlert?: string | null
  performance: SupplierPerformance
}

// ------------------------------------------------------------
// BENEFITS
// ------------------------------------------------------------
export interface Benefit {
  id: string
  projectId: string
  title: string
  category: string
  plannedValueM: number
  forecastValueM: number
  realisationDate: string
  status: string
  confidence: number
  leadIndicator: string
  lagIndicator: string
}

// ------------------------------------------------------------
// HR PERSONS
// ------------------------------------------------------------
export interface HrPerson {
  id: string
  name: string
  function: string
  level: string
  fte: number
  utilisation: number
  assignedProjectIds: string[]
}

export interface HrPersonsFile {
  persons: HrPerson[]
}

// ------------------------------------------------------------
// ASSURANCE COVERAGE & FINDINGS
// ------------------------------------------------------------
export interface AssuranceCoverageEntry {
  projectId: string
  productsDeployed: number
  productsAvailable: number
  riskScore: number
  coverageRatio: number
  gapScore: number
  status: string
}

export interface AssuranceDomain {
  level1Code: number
  level1Title: string
  description: string
  productsAvailable: number
  projectCoverage: AssuranceCoverageEntry[]
}

export interface AssuranceCoverageFile {
  coverageByDomain: AssuranceDomain[]
}

// Flattened form used in EnrichedProjectNode
export interface AssuranceCoverage {
  projectId: string
  domain: string
  productsDeployed: number
  productsAvailable: number
  coverageRatio: number
  gapScore: number
  status: string
}

export interface AssuranceFinding {
  id: string
  projectId: string
  reviewType: string
  reviewDate: string
  category: string
  title: string
  description: string
  severity: string         // 'CRITICAL' | 'MAJOR' | 'MINOR' | 'OBSERVATION'
  status: string           // 'Open' | 'Closed' | 'In Progress'
  owner: string
  targetCloseDate: string
}

// ------------------------------------------------------------
// RECONCILER (Watermelon detection)
// ------------------------------------------------------------
export interface ReconcilerFlag {
  indicator: string
  value: number
  threshold: number
  reported: RAGStatus
  calculated: RAGStatus
  type: string             // 'UNDERREPORTING' | 'OVERREPORTING'
  severity: string
  description: string
}

export interface IndependentEvidence {
  lastIndependentReview: string
  reviewFindings: string
  concordanceWithSelfReport: boolean
  product275Deployed: boolean
  product255Deployed: boolean
}

export interface Reconciler {
  projectId: string
  reportingPeriod: string
  reportedRagOverall: RAGStatus
  reportedRagCost: RAGStatus
  reportedRagSchedule: RAGStatus
  reportedRagPerformance: RAGStatus
  calculatedRagCost: RAGStatus
  calculatedRagSchedule: RAGStatus
  calculatedRagPerformance: RAGStatus
  cpi: number
  spi: number
  slippageDays: number
  openNcrs: number
  openCriticalRisks: number
  evidenceQualityScore: number
  independentVerificationDeployed: boolean
  credibilityDelta: string  // 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH'
  credibilityScore: number  // 0-100
  flags: ReconcilerFlag[]
  independentEvidence: IndependentEvidence
  narrative: string
  recommendedAction: string
}

// ------------------------------------------------------------
// TEMPORAL SNAPSHOTS
// ------------------------------------------------------------
export interface ProjectSnapshot {
  month: string
  cpi: number
  spi: number
  ragOverall: RAGStatus
  slippageDays: number
  eac: number
  credibilityScore: number
  openRisks: number
  aggregateRiskScore: number
  criticalRisks: number
  highRisks: number
  mediumRisks: number
  lowRisks: number
  riskVolatility: number
  pattern: ArchetypeName
}

export interface PortfolioSnapshot {
  month: string
  cpiMean: number
  spiMean: number
  redCount: number
  amberCount: number
  greenCount: number
  greenPct: number
  amberPct: number
  redPct: number
  totalBudget: number
  totalEAC: number
  costVariance: number
  avgSlippageDays: number
  openRisks: number
  avgCredibilityScore: number
  aggregateRiskScore: number
  criticalRisks: number
  highRisks: number
  mediumRisks: number
  lowRisks: number
  riskVolatility: number
}

export interface TemporalSnapshot {
  meta: {
    generatedAt: string
    months: number
    monthLabels: string[]
    projectCount: number
    patternCounts: Record<string, number>
    t0: string
  }
  portfolio: PortfolioSnapshot[]
  projects: Record<string, ProjectSnapshot[]>
}

// ------------------------------------------------------------
// BUSINESS CASES
// ------------------------------------------------------------
export type BreachStatus = 'COMFORTABLE' | 'WATCH' | 'WARNING' | 'BREACHED' | 'BREACHED_MATERIAL'
export type ReviewNoteStatus = 'NONE' | 'IN_PREPARATION' | 'SUBMITTED' | 'APPROVED'

export interface ScopeChange {
  changeId: string
  date: string
  description: string
  costImpactM: number
  scheduleImpactDays: number
  approvedBy: string
  withinDelegation: boolean
  category: string
}

export interface BusinessCase {
  id: string
  projectId: string
  projectShortName: string
  businessCaseType: string
  approvalDate: string
  approvingAuthority: string
  approvedCostCeilingM: number
  approvedScheduleEnd: string
  currentForecastEnd: string
  scheduleHeadroomDays: number
  costTolerancePct: number
  scheduleToleranceDays: number
  approvedScope: string
  currentEacM: number
  headroomM: number
  headroomPct: number
  breachStatus: BreachStatus
  cumulativeScopeChangeCostM: number
  cumulativeScopeChangeScheduleDays: number
  reviewNoteStatus: ReviewNoteStatus
  reviewNoteValueM: number | null
  reviewNoteReason: string | null
  reviewNoteTargetApprovalDate: string | null
  reviewNoteSubmittedDate: string | null
  lastReviewDate: string
  nextScheduledReview: string
  scopeChanges: ScopeChange[]
}

// ------------------------------------------------------------
// ENRICHED NODE (assembled graph node)
// ------------------------------------------------------------
export interface EnrichedProjectNode {
  // Core project
  project: Project
  // Linked data
  financial: Financial | null
  forecast: ProjectForecast | null
  businessCase: BusinessCase | null
  risks: Risk[]
  milestones: Milestone[]
  supplier: Supplier | null
  reconciler: Reconciler | null
  assuranceCoverage: AssuranceCoverage[]
  assuranceFindings: AssuranceFinding[]
  benefits: Benefit[]
  hrPersons: HrPerson[]
  // Computed
  snapshots: ProjectSnapshot[]
  // Spatial (assigned in Phase 3)
  position?: { x: number; y: number; z: number }
}

// ------------------------------------------------------------
// GALAXY GRAPH (top-level assembled model)
// ------------------------------------------------------------
export interface GalaxyMetadata {
  totalProjects: number
  breachCounts: Record<BreachStatus, number>
  reviewNoteCounts: Record<ReviewNoteStatus, number>
  ragCounts: Record<RAGStatus, number>
  t0: string
}

export interface GalaxyGraph {
  nodes: EnrichedProjectNode[]
  programmes: Programme[]
  strategicObjectives: StrategicObjective[]
  suppliers: Supplier[]
  forecastsMeta: ForecastsFile['meta']
  portfolioForecast: PortfolioForecastMonth[]
  portfolioSnapshots: PortfolioSnapshot[]
  temporalMonthLabels: string[]
  metadata: GalaxyMetadata
}
