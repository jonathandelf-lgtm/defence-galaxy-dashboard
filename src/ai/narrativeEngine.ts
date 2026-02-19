// ============================================================
// NARRATIVE ENGINE — Phase 8
// Assembles full project context from the GalaxyGraph and calls
// the Anthropic API to generate plain-English explanations.
//
// Key design decisions:
// - Context assembly is a pure function (no side effects).
// - API call uses streaming for progressive UI rendering.
// - Graceful degradation: if no API key, returns a rich
//   data-summary fallback so the panel is still useful.
// - System prompt follows CLAUDE.md spec: senior UK defence
//   acquisition analyst, 4-section structured response.
// ============================================================

import Anthropic from '@anthropic-ai/sdk'
import type { EnrichedProjectNode } from '../data/types'

// ────────────────────────────────────────────────────────────
// TYPES
// ────────────────────────────────────────────────────────────

export interface NarrativeContext {
  projectId: string
  projectName: string
  question: string               // The user's question
  contextPayload: string         // Serialised JSON context string
}

export interface NarrativeStreamChunk {
  type: 'delta' | 'done' | 'error'
  text?: string
  error?: string
}

export type StreamCallback = (chunk: NarrativeStreamChunk) => void

// Pre-built question templates shown as one-click buttons
export interface PrebuiltQuestion {
  id: string
  label: string
  prompt: string
}

export const PREBUILT_QUESTIONS: PrebuiltQuestion[] = [
  {
    id: 'why_risk',
    label: 'Why is this at risk?',
    prompt: 'Why is this project forecast to deteriorate? Explain the primary drivers of cost and schedule risk based on the data provided, and assess the probability of the situation worsening over the next 6 months.',
  },
  {
    id: 'supplier_risk',
    label: 'Supplier risk impact?',
    prompt: 'Analyse the supplier risk for this project. How financially healthy is the prime contractor, what are the delivery performance indicators, and how might supplier issues affect this project\'s cost and schedule forecast?',
  },
  {
    id: 'what_changed',
    label: 'What has changed?',
    prompt: 'Looking at this project\'s historical trajectory and current performance indicators, what has changed from baseline? Identify the key turning points in cost performance (CPI), schedule performance (SPI), and risk profile.',
  },
  {
    id: 'bc_breach',
    label: 'Business case position?',
    prompt: 'Assess the business case position for this project. Is it within its approved cost ceiling, what is the headroom trend, and what governance actions are required given the current breach or watch status?',
  },
  {
    id: 'recovery',
    label: 'Can it recover?',
    prompt: 'Given the current performance data, archetype pattern, and risk profile, is recovery to GREEN achievable? What specific actions would be required, and what is the realistic probability of returning to within budget and schedule tolerance?',
  },
]

// ────────────────────────────────────────────────────────────
// CONTEXT ASSEMBLER
// Builds a structured JSON payload from the EnrichedProjectNode.
// Sent to the AI as the factual evidence base.
// ────────────────────────────────────────────────────────────

export function assembleContext(node: EnrichedProjectNode): string {
  const { project, financial, forecast, businessCase, risks, milestones,
          supplier, reconciler, assuranceFindings, benefits, hrPersons, snapshots } = node

  // Top 3 risks by pre-score
  const topRisks = [...risks]
    .sort((a, b) => b.preScore - a.preScore)
    .slice(0, 3)
    .map(r => ({
      title: r.title,
      category: r.category,
      preScore: r.preScore,
      probability: r.probability,
      impact: r.impact,
      trend: r.trend,
      status: r.status,
      costImpactRangeM: `£${r.quantifiedCostMinM}M–£${r.quantifiedCostMaxM}M`,
      response: r.response,
      proximity: r.proximity,
    }))

  // Next 4 milestones (upcoming, not missed)
  const upcomingMilestones = [...milestones]
    .filter(m => m.status !== 'Missed')
    .sort((a, b) => a.forecastDate.localeCompare(b.forecastDate))
    .slice(0, 4)
    .map(m => ({
      title: m.title,
      type: m.milestoneType,
      baselineDate: m.baselineDate,
      forecastDate: m.forecastDate,
      slippageDays: m.slippageDays,
      status: m.status,
      isCriticalPath: m.isCriticalPath,
    }))

  // Historical snapshots: last 6 months for trend context
  const recentSnapshots = [...snapshots]
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 6)
    .map(s => ({
      month: s.month,
      rag: s.ragOverall,
      cpi: s.cpi,
      spi: s.spi,
      slippageDays: s.slippageDays,
      credibilityScore: s.credibilityScore,
      pattern: s.pattern,
    }))

  // Forecast summary (6-month forward outlook)
  const forecastSummary = forecast ? {
    pattern: forecast.pattern,
    patternMatch: {
      bestMatch: forecast.patternMatch.bestMatch,
      similarity: forecast.patternMatch.bestSimilarity,
    },
    cpiLinearSlope: forecast.cpiLinSlope,
    cpiTrendR2: forecast.cpiLinR2,
    monthsToRedThreshold: forecast.monthsToRedThreshold,
    monteCarloCpi: forecast.monteCarlo.cpi,
    monteCarloEacM: forecast.monteCarlo.cost,
    monteCarloSlipMonths: forecast.monteCarlo.slipMonths,
    alerts: forecast.alerts,
    sixMonthCpiForecast: {
      p50: forecast.forecastCpi[5]?.p50 ?? null,
      p80: forecast.forecastCpi[5]?.p80 ?? null,
      p90: forecast.forecastCpi[5]?.p90 ?? null,
    },
    ragForecastAt6Months: {
      p50: forecast.ragForecast[5]?.p50 ?? null,
      p80: forecast.ragForecast[5]?.p80 ?? null,
      p90: forecast.ragForecast[5]?.p90 ?? null,
    },
  } : null

  // Assurance findings (open, by severity)
  const openFindings = assuranceFindings
    .filter(f => f.status !== 'Closed')
    .map(f => ({
      reviewType: f.reviewType,
      category: f.category,
      title: f.title,
      severity: f.severity,
      status: f.status,
    }))

  // Key HR persons
  const keyStaff = hrPersons.slice(0, 5).map(p => ({
    function: p.function,
    level: p.level,
    utilisation: p.utilisation,
    assignedProjectCount: p.assignedProjectIds.length,
  }))

  // Benefits summary
  const benefitsSummary = benefits.slice(0, 3).map(b => ({
    title: b.title,
    category: b.category,
    plannedValueM: b.plannedValueM,
    forecastValueM: b.forecastValueM,
    confidence: b.confidence,
    status: b.status,
  }))

  const contextObject = {
    // ── PROJECT IDENTITY ──────────────────────────────────
    project: {
      id: project.id,
      name: project.fullName,
      shortName: project.shortName,
      programme: project.programmeId,
      strategicObjective: project.strategicObjectiveId,
      category: project.category,
      cadmidPhase: project.cadmidPhase,
      contractType: project.contractType,
      sro: project.sro,
      projectManager: project.projectManager,
      primeContractor: project.primeContractor,
      budgetM: project.budget,
      trlCurrent: project.trlCurrent,
      trlTarget: project.trlTarget,
      isFlagship: project.isFlagship,
      nextGateway: project.nextGateway,
      nextGatewayDate: project.nextGatewayDate,
      gatewayRating: project.gatewayRating,
    },
    // ── CURRENT RAG STATUS ────────────────────────────────
    currentStatus: {
      ragOverall: project.ragOverall,
      ragCost: project.ragCost,
      ragSchedule: project.ragSchedule,
      ragPerformance: project.ragPerformance,
      ragPreviousOverall: project.ragPreviousOverall,
      cpi: project.cpi,
      spi: project.spi,
      slippageDays: project.slippageDays,
    },
    // ── FINANCIAL PERFORMANCE ─────────────────────────────
    financials: financial ? {
      budgetAtCompletionM: financial.budgetAtCompletion,
      estimateAtCompletionM: financial.estimateAtCompletion,
      varianceAtCompletionM: financial.varianceAtCompletion,
      contingencyRemainingM: financial.contingencyRemaining,
      contingencyUsedPct: financial.contingencyBudget > 0
        ? Math.round((financial.contingencyUsed / financial.contingencyBudget) * 100)
        : 0,
      earnedValueM: financial.earnedValue,
      actualCostM: financial.actualCost,
      cpi: financial.cpi,
      spi: financial.spi,
      narrative: financial.narrative,
    } : null,
    // ── BUSINESS CASE ─────────────────────────────────────
    businessCase: businessCase ? {
      type: businessCase.businessCaseType,
      approvedCostCeilingM: businessCase.approvedCostCeilingM,
      currentEacM: businessCase.currentEacM,
      headroomM: businessCase.headroomM,
      headroomPct: businessCase.headroomPct,
      breachStatus: businessCase.breachStatus,
      reviewNoteStatus: businessCase.reviewNoteStatus,
      reviewNoteValueM: businessCase.reviewNoteValueM,
      reviewNoteReason: businessCase.reviewNoteReason,
      scheduleHeadroomDays: businessCase.scheduleHeadroomDays,
      cumulativeScopeChangeCostM: businessCase.cumulativeScopeChangeCostM,
      approvingAuthority: businessCase.approvingAuthority,
    } : null,
    // ── FORECAST & ENSEMBLE ───────────────────────────────
    forecastSummary,
    // ── HISTORICAL TREND (last 6 months) ──────────────────
    historicalTrend: recentSnapshots,
    // ── RISKS ─────────────────────────────────────────────
    topRisks,
    totalOpenRisks: risks.filter(r => r.status === 'Open').length,
    totalHighRisks: risks.filter(r => r.ragRating === 'High').length,
    // ── MILESTONES ────────────────────────────────────────
    upcomingMilestones,
    missedMilestones: milestones.filter(m => m.status === 'Missed').length,
    criticalPathMilestonesAtRisk: milestones.filter(
      m => m.isCriticalPath && (m.status === 'At Risk' || m.status === 'Missed')
    ).length,
    // ── SUPPLIER ──────────────────────────────────────────
    supplier: supplier ? {
      name: supplier.name,
      type: supplier.type,
      country: supplier.country,
      ragOverall: supplier.ragOverall,
      financialHealthScore: supplier.financialHealthScore,
      creditRating: supplier.creditRating,
      revenueGrowth: supplier.revenueGrowth,
      operatingMargin: supplier.operatingMargin,
      keyPersonnelRisk: supplier.keyPersonnelRisk,
      geopoliticalRiskScore: supplier.geopoliticalRiskScore,
      deliveryOnTimePct: supplier.performance.deliveryOnTime,
      qualityScore: supplier.performance.qualityScore,
      financialAlert: supplier.financialAlert,
      geopoliticalAlert: supplier.geopoliticalAlert,
    } : null,
    // ── ASSURANCE & RECONCILER ────────────────────────────
    assurance: reconciler ? {
      credibilityScore: reconciler.credibilityScore,
      credibilityDelta: reconciler.credibilityDelta,
      reportedRagOverall: reconciler.reportedRagOverall,
      calculatedRagCost: reconciler.calculatedRagCost,
      calculatedRagSchedule: reconciler.calculatedRagSchedule,
      watermelonFlags: reconciler.flags.filter(f => f.type === 'UNDERREPORTING').length,
      openNcrs: reconciler.openNcrs,
      openCriticalRisks: reconciler.openCriticalRisks,
      independentVerification: reconciler.independentVerificationDeployed,
      narrative: reconciler.narrative,
      recommendedAction: reconciler.recommendedAction,
    } : null,
    openAssuranceFindings: openFindings,
    // ── HR ────────────────────────────────────────────────
    keyStaff,
    // ── BENEFITS ──────────────────────────────────────────
    benefitsSummary,
  }

  return JSON.stringify(contextObject, null, 2)
}

// ────────────────────────────────────────────────────────────
// SYSTEM PROMPT
// ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a senior UK defence acquisition analyst with deep expertise in the CADMID cycle, Earned Value Management, IPA Gateway Reviews, and HM Treasury Green Book business case governance.

You have been provided with structured JSON data from a live portfolio management system covering one specific project. Your task is to analyse this data and provide a clear, evidence-based answer to the analyst's question.

MANDATORY RULES:
1. Only reference facts that appear in the provided JSON data. Never invent figures, dates, or names.
2. Use UK English spelling throughout (programme, organisation, licence, analyse).
3. Use UK defence terminology: RAG, CPI, SPI, CADMID, KDP, BAC, EAC, VAC, TRL, IPA, SRO, Review Note, CPIF, FFP.
4. Be precise with numbers — quote specific values from the data rather than approximations.
5. Structure every response with these four sections:
   **1. Current Status** — What is the project's position today?
   **2. Forecast Analysis** — What does the ensemble forecast show and why?
   **3. Key Risks** — What are the primary risks to cost and schedule?
   **4. Recommended Action** — What should the SRO or programme team do now?
6. Keep your response concise — aim for 300–500 words total. Be direct, not verbose.
7. If the data shows a watermelon situation (reported GREEN but calculated AMBER/RED), flag this explicitly.
8. If the business case is BREACHED or BREACHED_MATERIAL, state the governance position clearly.`

// ────────────────────────────────────────────────────────────
// FALLBACK — Rich data summary when no API key is available
// ────────────────────────────────────────────────────────────

function generateFallbackNarrative(node: EnrichedProjectNode, question: string): string {
  const { project, financial, businessCase, forecast, risks, reconciler } = node

  const topRisk = [...risks].sort((a, b) => b.preScore - a.preScore)[0]
  const watermelonFlags = reconciler?.flags?.filter(f => f.type === 'UNDERREPORTING') ?? []

  const lines: string[] = []

  lines.push(`**1. Current Status**`)
  lines.push(`${project.fullName} (${project.shortName}) is currently reporting **${project.ragOverall}** overall (Cost: ${project.ragCost}, Schedule: ${project.ragSchedule}, Performance: ${project.ragPerformance}). CPI is ${project.cpi.toFixed(3)} and SPI is ${project.spi.toFixed(3)} with ${project.slippageDays} days slippage against baseline.`)

  if (businessCase) {
    if (businessCase.breachStatus === 'BREACHED' || businessCase.breachStatus === 'BREACHED_MATERIAL') {
      lines.push(`⚠ The project is **${businessCase.breachStatus.replace('_', ' ')}** on its business case — EAC of £${businessCase.currentEacM.toFixed(1)}M exceeds the approved ceiling of £${businessCase.approvedCostCeilingM.toFixed(1)}M by £${Math.abs(businessCase.headroomM).toFixed(1)}M (${Math.abs(businessCase.headroomPct).toFixed(1)}%). Review Note status: ${businessCase.reviewNoteStatus.replace('_', ' ')}.`)
    }
  }

  if (watermelonFlags.length > 0) {
    lines.push(`⚠ **Watermelon risk detected**: ${watermelonFlags.length} indicator(s) show reported RAG is more favourable than calculated RAG. Credibility score: ${reconciler?.credibilityScore}/100.`)
  }

  lines.push(``)
  lines.push(`**2. Forecast Analysis**`)
  if (forecast) {
    lines.push(`Pattern archetype: **${forecast.patternMatch.bestMatch}** (similarity: ${(forecast.patternMatch.bestSimilarity * 100).toFixed(0)}%). CPI trend slope: ${forecast.cpiLinSlope > 0 ? '+' : ''}${forecast.cpiLinSlope.toFixed(4)}/month (R²=${forecast.cpiLinR2.toFixed(2)}).`)
    if (forecast.monthsToRedThreshold !== null) {
      lines.push(`⚠ Forecast indicates breach of RED threshold in approximately **${forecast.monthsToRedThreshold} months** at current trajectory.`)
    }
    const mc = forecast.monteCarlo
    lines.push(`Monte Carlo EAC: P50=£${mc.cost.p50.toFixed(1)}M, P80=£${mc.cost.p80.toFixed(1)}M, P90=£${mc.cost.p90.toFixed(1)}M (budget: £${mc.cost.budget.toFixed(1)}M).`)
    if (forecast.alerts.length > 0) {
      lines.push(`Active alerts: ${forecast.alerts.map(a => a.message).join('; ')}.`)
    }
  }

  lines.push(``)
  lines.push(`**3. Key Risks**`)
  if (topRisk) {
    lines.push(`Highest-scored risk: **${topRisk.title}** (pre-score: ${topRisk.preScore}, trend: ${topRisk.trend}). Quantified cost impact: £${topRisk.quantifiedCostMinM.toFixed(1)}M–£${topRisk.quantifiedCostMaxM.toFixed(1)}M. ${risks.filter(r => r.ragRating === 'High').length} high-rated risks open.`)
  } else {
    lines.push(`No risk data available for this project.`)
  }

  lines.push(``)
  lines.push(`**4. Recommended Action**`)
  if (reconciler?.recommendedAction) {
    lines.push(reconciler.recommendedAction)
  } else {
    lines.push(`Review current cost and schedule performance with the SRO. Assess whether business case headroom is sufficient and whether a Review Note is required.`)
  }

  lines.push(``)
  lines.push(`---`)
  lines.push(`*Note: AI narrative engine is offline (ANTHROPIC_API_KEY not configured). This is an automated data summary. Set the environment variable to enable full AI-generated analysis.*`)

  return lines.join('\n')
}

// ────────────────────────────────────────────────────────────
// MAIN API CALL — Streaming
// ────────────────────────────────────────────────────────────

export async function streamNarrative(
  node: EnrichedProjectNode,
  question: string,
  onChunk: StreamCallback
): Promise<void> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined

  // ── No API key: return rich fallback immediately ──────────
  if (!apiKey) {
    const fallback = generateFallbackNarrative(node, question)
    // Simulate streaming for consistent UX
    const words = fallback.split(' ')
    for (let i = 0; i < words.length; i++) {
      onChunk({ type: 'delta', text: words[i] + (i < words.length - 1 ? ' ' : '') })
      // Small delay to simulate streaming
      await new Promise(resolve => setTimeout(resolve, 12))
    }
    onChunk({ type: 'done' })
    return
  }

  // ── Assemble context payload ──────────────────────────────
  const contextPayload = assembleContext(node)

  const userMessage = `Project context data (JSON):
\`\`\`json
${contextPayload}
\`\`\`

Analyst question: ${question}`

  // ── Call Anthropic API with streaming ────────────────────
  try {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    })

    for await (const chunk of stream) {
      if (
        chunk.type === 'content_block_delta' &&
        chunk.delta.type === 'text_delta'
      ) {
        onChunk({ type: 'delta', text: chunk.delta.text })
      }
    }

    onChunk({ type: 'done' })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown API error'
    onChunk({ type: 'error', error: `Anthropic API error: ${message}` })
  }
}

// ────────────────────────────────────────────────────────────
// FOLLOW-UP CONVERSATION
// For multi-turn chat in the AI panel. Keeps conversation
// history and appends the new user message.
// ────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function streamFollowUp(
  node: EnrichedProjectNode,
  history: ChatMessage[],
  userMessage: string,
  onChunk: StreamCallback
): Promise<void> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined

  if (!apiKey) {
    onChunk({ type: 'delta', text: '*(AI offline — set VITE_ANTHROPIC_API_KEY to enable follow-up questions)*' })
    onChunk({ type: 'done' })
    return
  }

  const contextPayload = assembleContext(node)

  // First message always carries the full context
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
    {
      role: 'user',
      content: `Project context data (JSON):\n\`\`\`json\n${contextPayload}\n\`\`\`\n\nInitial analysis request: Please be ready to answer follow-up questions about this project based on the data above.`,
    },
    {
      role: 'assistant',
      content: history[0]?.role === 'assistant' ? history[0].content : 'I have reviewed the project data and am ready to answer your questions.',
    },
    // Append subsequent history
    ...history.slice(1).map(m => ({ role: m.role, content: m.content })),
    // New user message
    { role: 'user', content: userMessage },
  ]

  try {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages,
    })

    for await (const chunk of stream) {
      if (
        chunk.type === 'content_block_delta' &&
        chunk.delta.type === 'text_delta'
      ) {
        onChunk({ type: 'delta', text: chunk.delta.text })
      }
    }

    onChunk({ type: 'done' })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown API error'
    onChunk({ type: 'error', error: `Anthropic API error: ${message}` })
  }
}
