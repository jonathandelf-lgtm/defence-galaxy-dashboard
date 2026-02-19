// ============================================================
// GALAXY GRAPH ASSEMBLER
// Builds the unified GalaxyGraph object at startup by joining
// all 15 JSON data sources by their foreign key relationships.
// ============================================================

import {
  projects,
  programmes,
  strategicObjectives,
  forecasts,
  milestones,
  risks,
  suppliers,
  financials,
  benefits,
  hrPersonsFile,
  assuranceCoverageFile,
  assuranceFindings,
  reconciler,
  temporalSnapshots,
  businessCases,
} from './loaders'

import type {
  EnrichedProjectNode,
  GalaxyGraph,
  GalaxyMetadata,
  BreachStatus,
  ReviewNoteStatus,
  RAGStatus,
} from './types'

// Build lookup maps for O(1) join performance
const financialByProject = new Map(financials.map(f => [f.projectId, f]))
const businessCaseByProject = new Map(businessCases.map(bc => [bc.projectId, bc]))
const supplierById = new Map(suppliers.map(s => [s.id, s]))
const reconcilerByProject = new Map(reconciler.map(r => [r.projectId, r]))

// Group arrays by projectId
function groupByProject<T extends { projectId: string }>(arr: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of arr) {
    const existing = map.get(item.projectId) ?? []
    existing.push(item)
    map.set(item.projectId, existing)
  }
  return map
}

const risksByProject = groupByProject(risks)
const milestonesByProject = groupByProject(milestones)
const benefitsByProject = groupByProject(benefits)
const assuranceFindingsByProject = groupByProject(assuranceFindings)

// HR persons: one person can be assigned to multiple projects
// Build project -> persons[] map
const hrByProject = new Map<string, typeof hrPersonsFile.persons>()
for (const person of hrPersonsFile.persons) {
  for (const pid of person.assignedProjectIds) {
    const existing = hrByProject.get(pid) ?? []
    existing.push(person)
    hrByProject.set(pid, existing)
  }
}

// Assurance coverage: flatten nested domain structure to per-project map
const assuranceCoverageByProject = new Map<string, Array<{
  domain: string
  productsDeployed: number
  productsAvailable: number
  coverageRatio: number
  gapScore: number
  status: string
}>>()
for (const domain of assuranceCoverageFile.coverageByDomain) {
  for (const entry of domain.projectCoverage) {
    const existing = assuranceCoverageByProject.get(entry.projectId) ?? []
    existing.push({
      domain: domain.level1Title,
      productsDeployed: entry.productsDeployed,
      productsAvailable: entry.productsAvailable,
      coverageRatio: entry.coverageRatio,
      gapScore: entry.gapScore,
      status: entry.status,
    })
    assuranceCoverageByProject.set(entry.projectId, existing)
  }
}

// Assemble enriched nodes
const nodes: EnrichedProjectNode[] = projects.map(project => {
  const projectForecasts = forecasts.projects[project.id] ?? null
  const snapshots = temporalSnapshots.projects?.[project.id] ?? []
  const rawCoverage = assuranceCoverageByProject.get(project.id) ?? []
  const coverage = rawCoverage.map(c => ({ projectId: project.id, ...c }))

  return {
    project,
    financial: financialByProject.get(project.id) ?? null,
    forecast: projectForecasts,
    businessCase: businessCaseByProject.get(project.id) ?? null,
    risks: risksByProject.get(project.id) ?? [],
    milestones: milestonesByProject.get(project.id) ?? [],
    supplier: supplierById.get(project.supplierId) ?? null,
    reconciler: reconcilerByProject.get(project.id) ?? null,
    assuranceCoverage: coverage,
    assuranceFindings: assuranceFindingsByProject.get(project.id) ?? [],
    benefits: benefitsByProject.get(project.id) ?? [],
    hrPersons: hrByProject.get(project.id) ?? [],
    snapshots,
  }
})

// Compute metadata
const breachCounts: Record<BreachStatus, number> = {
  COMFORTABLE: 0,
  WATCH: 0,
  WARNING: 0,
  BREACHED: 0,
  BREACHED_MATERIAL: 0,
}
const reviewNoteCounts: Record<ReviewNoteStatus, number> = {
  NONE: 0,
  IN_PREPARATION: 0,
  SUBMITTED: 0,
  APPROVED: 0,
}
const ragCounts: Record<RAGStatus, number> = { GREEN: 0, AMBER: 0, RED: 0 }

for (const node of nodes) {
  ragCounts[node.project.ragOverall]++
  if (node.businessCase) {
    breachCounts[node.businessCase.breachStatus]++
    reviewNoteCounts[node.businessCase.reviewNoteStatus]++
  }
}

const metadata: GalaxyMetadata = {
  totalProjects: nodes.length,
  breachCounts,
  reviewNoteCounts,
  ragCounts,
  t0: forecasts.meta.t0,
}

export const galaxyGraph: GalaxyGraph = {
  nodes,
  programmes,
  strategicObjectives,
  suppliers,
  forecastsMeta: forecasts.meta,
  portfolioForecast: forecasts.portfolio.baseCase,
  portfolioSnapshots: temporalSnapshots.portfolio,
  temporalMonthLabels: temporalSnapshots.meta.monthLabels,
  metadata,
}

// Startup console diagnostics
console.log(`Galaxy loaded: ${metadata.totalProjects} projects`)
console.log(
  `RAG status: ${ragCounts.GREEN} GREEN, ${ragCounts.AMBER} AMBER, ${ragCounts.RED} RED`
)
console.log(
  `Breach status: ${breachCounts.COMFORTABLE} COMFORTABLE, ${breachCounts.WATCH} WATCH, ` +
  `${breachCounts.WARNING} WARNING, ${breachCounts.BREACHED} BREACHED, ` +
  `${breachCounts.BREACHED_MATERIAL} BREACHED_MATERIAL`
)
console.log(
  `Review Notes: ${reviewNoteCounts.IN_PREPARATION} IN_PREPARATION, ` +
  `${reviewNoteCounts.SUBMITTED} SUBMITTED, ${reviewNoteCounts.APPROVED} APPROVED`
)

// Debug: log ensemble computation for first 3 projects
nodes.slice(0, 3).forEach(node => {
  const f = node.forecast
  if (f) {
    const mc = f.monteCarlo
    console.log(
      `[Ensemble debug] ${node.project.shortName}: pattern=${f.pattern}, ` +
      `cpiLinSlope=${f.cpiLinSlope}, r2=${f.cpiLinR2}, ` +
      `MC p50=${mc.cpi.p50} p80=${mc.cpi.p80} p90=${mc.cpi.p90}`
    )
  }
})
