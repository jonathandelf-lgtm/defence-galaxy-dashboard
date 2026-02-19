# Claude Code Prompt: Generate Hidden Attribute Longitudinal Data

## Context

You are working on a portfolio management simulation for a UK defence acquisition portfolio of 100 projects. The simulation has three time views — past (24 months of snapshots), present (current state), and future (12-month ensemble forecast). Currently, `ragOverall` in the present view is a hardcoded editorial label in `projects.json`. The goal is to replace this with a computed RAG derived from a richer set of "hidden attribute" signals that would, in a real system, be collected from multiple tooling integrations.

You have three input files available in the project directory:

- **`projects.json`** — array of 100 project objects. Relevant fields per project: `id`, `shortName`, `ragOverall` (current static label, GREEN/AMBER/RED), `ragPreviousOverall`, `cpi`, `spi`, `slippageDays`, `cadmidPhase`, `budget`, `category`
- **`temporal-snapshots.json`** — structure: `{ meta, portfolio, projects: { [projectId]: [ { month, cpi, spi, ragOverall, slippageDays, eac, credibilityScore, openRisks, aggregateRiskScore, criticalRisks, highRisks, mediumRisks, lowRisks, riskVolatility, pattern } ] } }` — 24 monthly snapshots per project from 2023-04 to 2025-03
- **`hr-persons.json`** — structure: `{ persons: [ { id, name, function, level, fte, assignedProjectIds, utilisation } ], projectAllocations: [ { projectId, functionAllocations: { [functionName]: [ { personId, allocatedFte } ] }, totalFte } ] }`. Functions are: Commercial, Project Controls Finance, Project Controls Scheduling, Project Controls Risk, Engineering, Engineering Safety, Project Delivery, Project Security, Business Support. Person levels: Junior, Mid, Senior, Lead.

---

## Task

Generate a new JSON file: **`hidden-attributes.json`**

This file must produce plausible longitudinal data for five "hidden attribute" dimensions per project, covering:

- **24 months of historical data** (2023-04 to 2025-03, matching temporal-snapshots)
- **1 month of present data** (2025-04, the current period — t0+1)
- **12 months of future projections** (2025-05 to 2026-04)

The five dimensions are described below. Each must be **causally coherent** with the project's existing `ragOverall` history, `cpi`, `spi`, pattern classification, and CADMID phase.

---

## The Five Hidden Attribute Dimensions

### 1. Financial Forecast Accuracy Variance (`forecastVariance`)
Measures how much the project's cost forecast (EAC) shifts month-on-month relative to budget. Computed as the standard deviation of monthly EAC percentage changes over a rolling 6-month window.

**Per monthly record:**
```json
{
  "eacReported": 934.5,
  "eacVariancePct": 0.8,
  "rollingVariance6m": 1.2,
  "forecastStabilityScore": 72
}
```
- `eacReported`: EAC in £M for that month (must be consistent with temporal-snapshots `eac` for historical months)
- `eacVariancePct`: month-on-month EAC change as percentage of budget
- `rollingVariance6m`: rolling 6-month std dev of `eacVariancePct` (higher = more volatile)
- `forecastStabilityScore`: 0–100, where 100 = perfectly stable. Inverse of variance, scaled.

**Calibration rules:**
- Projects with pattern `STEADY_GREEN` or `GRADUAL_DECLINE` (benign): low variance (rollingVariance6m < 1.5), high stability score (75–95)
- Projects with pattern `VOLATILITY` or `CHRONIC_AMBER`: medium variance (1.5–3.5), stability score (45–70)
- Projects with pattern `CATASTROPHIC` or `SUDDEN_SHOCK`: high variance (3.5–8.0), stability score (10–45)
- RED ragOverall projects: variance should be elevated in history; future trend must show continued elevation or increase
- GREEN projects: variance low historically; future may show slight upward creep unless pattern is STEADY_GREEN

---

### 2. Risk Register Volatility (`riskRegisterVolatility`)
Measures the churn and instability of the risk register — not just count, but frequency of risk addition, removal, rescoring, and reappearance.

**Per monthly record:**
```json
{
  "openRisks": 4,
  "risksAdded": 1,
  "risksClosed": 0,
  "risksRescored": 2,
  "risksReactivated": 0,
  "churnIndex": 0.42,
  "registerStabilityScore": 61
}
```
- `openRisks`: must match temporal-snapshots `openRisks` for historical months
- `risksAdded`: new risks opened that month (0–5 typically)
- `risksClosed`: risks formally closed (0–3)
- `risksRescored`: existing risks with changed probability/impact score (0–4)
- `risksReactivated`: risks previously closed that were reopened (0–2; elevated on distressed projects)
- `churnIndex`: weighted sum: (added × 0.3 + closed × 0.1 + rescored × 0.25 + reactivated × 0.5) / max(openRisks, 1), capped at 1.0
- `registerStabilityScore`: 0–100. High churn = low score. A healthy register is actively managed but not chaotic.

**Calibration rules:**
- `STEADY_GREEN`: low churn, mostly stable. risksAdded/closed balanced, few rescores. Stability 75–95.
- `VOLATILITY`: irregular pattern — bursts of additions followed by closures without resolution. Stability 40–65.
- `CATASTROPHIC`: high reactivation, risks added faster than closed, many rescores. Stability 10–40.
- Future trend for RED projects: churnIndex should increase 5–15% over forecast horizon unless remediation is modelled.

---

### 3. Personnel Stability (`personnelStability`)
Tracks staffing continuity on the project team over time. Derived from `hr-persons.json` for the current state, then modelled backwards historically and forward as a trend.

For each project, the **current allocated team** can be read from `projectAllocations`. Use this as the t0 baseline, then model historical and future changes.

**Per monthly record:**
```json
{
  "totalFte": 10.8,
  "plannedFte": 11.0,
  "fteGapPct": 1.8,
  "seniorStaffCount": 4,
  "staffChangesThisMonth": 1,
  "cumulativeTurnoverPct12m": 18.2,
  "keyRoleVacancies": 0,
  "personnelStabilityScore": 74
}
```
- `totalFte`: actual FTE on project that month (use `projectAllocations.totalFte` for t0; model as fluctuating ±10–20% historically)
- `plannedFte`: what FTE the project should have (set as a slightly higher fixed value derived from project size/budget)
- `fteGapPct`: `(plannedFte - totalFte) / plannedFte × 100`; positive = understaffed
- `seniorStaffCount`: count of Senior/Lead level persons allocated (derive from hr-persons; model fluctuations over time)
- `staffChangesThisMonth`: number of persons added or removed from the project team that month (0–3 typical, spikes on distressed projects)
- `cumulativeTurnoverPct12m`: rolling 12-month staff change count as % of average team size
- `keyRoleVacancies`: vacancies in critical roles — Project Delivery, Project Controls Finance, Commercial (0–3). Elevated on RED projects.
- `personnelStabilityScore`: 0–100. High gaps, high turnover, key vacancies = low score.

**Key roles that matter most** (vacancy here = score penalty):
- Project Delivery (most critical)
- Project Controls Finance
- Project Controls Scheduling
- Commercial

**Calibration rules:**
- GREEN projects: FTE close to planned (gap <5%), low turnover (<15% 12m), no key vacancies. Score 75–95.
- AMBER projects: moderate gap (5–15%), some turnover (15–25%), occasional key vacancy. Score 50–75.
- RED projects: significant gap (15–30%), high turnover (25–40%), persistent key vacancies. Score 20–50.
- Future trend: for deteriorating projects (RED or AMBER with declining CPI), staffing gaps should widen 2–5% per quarter over the forecast horizon. For STEADY_GREEN, remain stable.

---

### 4. Formal Change Request Rate (`changeRequestRate`)
Tracks the volume and velocity of formal change requests (business cases to adjust project scope, budget, or schedule baseline). A surge in changes signals baseline instability.

**Per monthly record:**
```json
{
  "changeRequestsSubmitted": 1,
  "changeRequestsApproved": 0,
  "changeRequestsPending": 2,
  "pendingValueAdjustmentM": 12.5,
  "changeVelocity3m": 1.3,
  "baselineStabilityScore": 68
}
```
- `changeRequestsSubmitted`: new formal change requests that month (0–4)
- `changeRequestsApproved`: changes approved (0–3)
- `changeRequestsPending`: cumulative pending changes (running total; cannot go negative)
- `pendingValueAdjustmentM`: £M of budget adjustment in pending/unresolved change requests
- `changeVelocity3m`: rolling 3-month average of submitted requests
- `baselineStabilityScore`: 0–100. High velocity, many pending = low score. 

**Calibration rules:**
- GREEN/STEADY projects: 0–1 changes per quarter, pending pool small (<3), pending value <3% of budget. Score 80–100.
- AMBER projects: 1–2 changes per month during difficult periods, pending 3–6. Score 50–75.
- RED projects: 2–4 changes per month, large pending value (5–15% of budget), approvals lagging submissions. Score 15–50.
- SUDDEN_SHOCK pattern: model a spike of 4–6 submissions in 1–2 months coinciding with when ragOverall turned RED in temporal-snapshots, then a tail.
- Future trend: for RED projects, continue elevated change velocity (+10–20% per quarter). For GREEN projects recovering, model gradual decrease.

---

### 5. Overtime / Resource Pressure (`resourcePressure`)
A proxy for whether the team is operating sustainably. In the absence of timesheet data, model this as a derived index from FTE gap, risk profile, and schedule slippage — representing the inferred pressure on the existing team.

**Per monthly record:**
```json
{
  "estimatedOvertimeIndex": 0.23,
  "schedulePressureScore": 61,
  "resourceUtilisationEstimate": 1.08,
  "sustainabilityScore": 64
}
```
- `estimatedOvertimeIndex`: 0.0–1.0 index. 0 = team working normal hours, 1.0 = extreme sustained overrun. Derived from: slippage trend + FTE gap + risk score.
- `schedulePressureScore`: 0–100 inverse of schedule confidence. Derived from SPI and slippageDays trend.
- `resourceUtilisationEstimate`: estimated utilisation ratio (1.0 = fully loaded, >1.0 = over-loaded). Can exceed 1.0 on distressed projects.
- `sustainabilityScore`: 0–100 composite. High overtime + high schedule pressure + under-resourced = low score.

**Calibration rules:**
- Must be mechanically consistent with temporal-snapshots SPI and slippageDays: when SPI < 0.9 and slippage is growing, overtime index should be elevated (>0.3).
- GREEN projects: overtime index <0.15, utilisation ~1.0, sustainability 75–95.
- AMBER: index 0.15–0.35, utilisation 1.0–1.15, sustainability 50–74.
- RED: index 0.35–0.75, utilisation 1.15–1.4, sustainability 15–50.
- Future: model as gradually increasing for declining projects (overtime index grows 0.03–0.08 per month for RED projects with worsening SPI forecast).

---

## Composite Stability Index

For each monthly record, compute a composite `stabilityIndex` (0–100) from the five dimension scores:

```
stabilityIndex = (
  forecastStabilityScore × 0.25 +
  registerStabilityScore × 0.20 +
  personnelStabilityScore × 0.20 +
  baselineStabilityScore × 0.20 +
  sustainabilityScore × 0.15
)
```

Also compute `stabilityTrend`: the linear slope of `stabilityIndex` over the last 3 months (negative = worsening, positive = improving).

---

## Output File Structure

```json
{
  "meta": {
    "generatedAt": "<ISO timestamp>",
    "description": "Hidden attribute longitudinal data for portfolio stability analysis",
    "dimensions": ["forecastVariance", "riskRegisterVolatility", "personnelStability", "changeRequestRate", "resourcePressure"],
    "historicalMonths": ["2023-04", ..., "2025-03"],
    "presentMonth": "2025-04",
    "forecastMonths": ["2025-05", ..., "2026-04"],
    "compositeWeights": {
      "forecastStabilityScore": 0.25,
      "registerStabilityScore": 0.20,
      "personnelStabilityScore": 0.20,
      "baselineStabilityScore": 0.20,
      "sustainabilityScore": 0.15
    }
  },
  "projects": {
    "PRJ-T01": {
      "projectId": "PRJ-T01",
      "shortName": "TEMPEST-SIS",
      "pattern": "CHRONIC_AMBER",
      "currentRag": "AMBER",
      "plannedFte": 12.0,
      "historical": [
        {
          "month": "2023-04",
          "forecastVariance": { ... },
          "riskRegisterVolatility": { ... },
          "personnelStability": { ... },
          "changeRequestRate": { ... },
          "resourcePressure": { ... },
          "stabilityIndex": 58.4,
          "stabilityTrend": null
        }
      ],
      "present": {
        "month": "2025-04",
        "forecastVariance": { ... },
        "riskRegisterVolatility": { ... },
        "personnelStability": { ... },
        "changeRequestRate": { ... },
        "resourcePressure": { ... },
        "stabilityIndex": 52.1,
        "stabilityTrend": -1.4
      },
      "forecast": [
        {
          "month": "2025-05",
          "forecastVariance": { ... },
          "riskRegisterVolatility": { ... },
          "personnelStability": { ... },
          "changeRequestRate": { ... },
          "resourcePressure": { ... },
          "stabilityIndex": 50.3,
          "stabilityTrend": -1.8,
          "projectedRag": "AMBER"
        }
      ]
    }
  }
}
```

---

## RAG Derivation for `projectedRag` in Forecast Records

Use this logic to compute `projectedRag` for each forecast month:

```
if stabilityIndex >= 70 AND cpiProjected >= 0.95 → GREEN
elif stabilityIndex >= 45 OR (cpiProjected >= 0.90 AND stabilityIndex >= 35) → AMBER
else → RED
```

Use the CPI forecast from `forecasts.json` (p50 value) if available, or extrapolate linearly from the last 3 months of historical CPI in temporal-snapshots.

---

## Critical Coherence Requirements

1. **Historical months must be byte-for-byte consistent** with temporal-snapshots where fields overlap (`openRisks`, `riskVolatility`, `eac`, `cpi`, `spi`). Read these from temporal-snapshots and use them as anchors — do not invent contradictory values.

2. **Pattern fidelity**: the overall shape of each hidden attribute time series must match the pattern label in temporal-snapshots (`STEADY_GREEN`, `VOLATILITY`, `CATASTROPHIC`, etc.). A CATASTROPHIC project must show deteriorating scores across most dimensions throughout its history.

3. **Future trend must be directionally committed**: do not produce flat futures. Every project should have a discernible trend (improving, worsening, or stable-then-deteriorating) in its forecast. RED projects should worsen. GREEN projects with GRADUAL_DECLINE should show a clear downward arc. RECOVERY projects should show improvement then plateau.

4. **Personnel data must be grounded in hr-persons.json**: use the actual `totalFte` from `projectAllocations` as the t0 value. For `plannedFte`, add 10–20% to current `totalFte` for AMBER/RED projects (they are understaffed), and add 2–5% for GREEN projects (nearly fully staffed). Senior/Lead counts must be derived from the actual persons allocated.

5. **Change request pending pool** must be monotonically increasing unless approvals > submissions in a given month. Pending value must be bounded by 0 and 20% of project budget.

6. **No dimension score should be exactly 0 or exactly 100** unless you are modelling a special boundary condition (e.g. a project that has just started). Scores should feel like noisy real data, not smooth curves.

---

## Implementation Notes for Claude Code

- Read all three input files at startup
- Process all 100 projects from projects.json
- For each project, read its 24-month temporal snapshot as the anchor series
- Read its hr-persons allocation as the t0 staffing baseline
- Generate historical data working forward from 2023-04 to 2025-03, ensuring each month's values are causally plausible given the prior month
- Generate the present month (2025-04) as a continuation
- Generate 12 forecast months (2025-05 to 2026-04) with committed directional trend
- Use seeded random noise (seed based on projectId hash) so the output is deterministic and reproducible
- Write output to `hidden-attributes.json`
- After generation, print a summary table: projectId | pattern | currentRag | stabilityIndex(t0) | stabilityTrend(t0) | projectedRag(2026-04)
- File size will be large (~15–25MB); use streaming writes if needed

---

## Acceptance Criteria

The generated file is valid if:
- All 100 projects are present
- Each has exactly 24 historical months, 1 present month, 12 forecast months
- No dimension score outside 0–100
- `stabilityIndex` is computable from its component scores using the stated weights
- `projectedRag` in forecast months is computable from `stabilityIndex` and projected CPI
- Historical `openRisks` values match temporal-snapshots within ±0 (exact match required)
- Historical `eacReported` values match temporal-snapshots `eac` within ±1% (floating point tolerance)
- All RED projects have mean historical `stabilityIndex` < 55
- All STEADY_GREEN pattern projects have mean historical `stabilityIndex` > 68
