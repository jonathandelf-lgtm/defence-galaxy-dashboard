# methodology-reference.md
# Defence Portfolio Dashboard — Domain Methodology Reference
> For Claude Code: Read this file before making any architectural, naming, or logic decisions.
> This is the domain knowledge layer for the Defence Galaxy Dashboard application.

---

## 1. UK Defence Acquisition — The CADMID Lifecycle

Every project in `projects.json` has a `cadmidPhase` field. This is the UK Ministry of Defence's standard acquisition lifecycle. Understanding it is essential for interpreting project context.

| Phase | Full Name | What's Happening | Typical KDP Gate |
|---|---|---|---|
| **Concept** | Concept | Capability gap identified; feasibility being studied | KDP A |
| **Assessment** | Assessment | Options analysed; business case being developed | KDP B / KDP C |
| **Demonstration** | Demonstration | System design, development, prototyping | KDP D (Main Gate) |
| **Manufacture** | Manufacture | Full-scale production and delivery | KDP E |
| **In-service** | In-service | Operational use; ongoing support | KDP F |
| **Disposal** | Disposal | Decommissioning | — |

**KDP D (Main Gate)** is the most critical decision point — it commits the full production budget. Projects in `Demonstration` phase carry the highest schedule and cost uncertainty. Projects in `Manufacture` should be more stable but are often where overruns crystallise.

**Key Decision Points (KDPs)** are governance gates. In `projects.json`, the `nextGateway` and `nextGatewayDate` fields show the next upcoming gate. A `gatewayRating` of RED means the project is unlikely to pass without remedial action.

---

## 2. Earned Value Management (EVM)

EVM is the primary performance measurement system for UK defence projects. All financial data in `financials.json` is structured around EVM. The three core data points are:

| Field | Abbreviation | Also Called | What It Means |
|---|---|---|---|
| `plannedValue` | PV | BCWS | Budgeted cost of work *scheduled* to be done by now |
| `earnedValue` | EV | BCWP | Budgeted cost of work *actually performed* by now |
| `actualCost` | AC | ACWP | Actual money *spent* to do that work |

### Derived Performance Indices

```
CPI (Cost Performance Index)      = EV / AC
SPI (Schedule Performance Index)  = EV / PV
```

**Interpreting CPI and SPI:**
- `= 1.0` — Exactly on plan
- `> 1.0` — Better than plan (under cost / ahead of schedule)
- `< 1.0` — Worse than plan (over cost / behind schedule)
- `< 0.85` — Industry threshold for RED status in UK defence
- `0.85–0.95` — AMBER (watch closely)
- `≥ 0.95` — GREEN

### Cost Forecast Terms

| Field | Abbreviation | Formula | Meaning |
|---|---|---|---|
| `budgetAtCompletion` | BAC | — | Original approved budget |
| `estimateAtCompletion` | EAC | BAC / CPI (simple) | Forecast final cost |
| `estimateToComplete` | ETC | EAC − AC | Remaining forecast spend |
| `varianceAtCompletion` | VAC | BAC − EAC | Overrun (negative) or saving (positive) |

**Contingency:** `contingencyBudget`, `contingencyUsed`, `contingencyRemaining` — contingency is the approved risk budget. When `contingencyRemaining` is low and CPI is declining, the project is in serious trouble with no financial buffer.

### RAG Thresholds (UK Defence Standard)

```
GREEN:  CPI ≥ 0.95  AND  SPI ≥ 0.95
AMBER:  CPI ∈ [0.85, 0.95)  OR  SPI ∈ [0.85, 0.95)
RED:    CPI < 0.85  OR  SPI < 0.85
```

These thresholds are applied in `reconciler.json` as `calculatedRag*` fields and compared against `reportedRag*` fields to detect optimism bias.

---

## 3. RAG Status & The Watermelon Problem

RAG (Red / Amber / Green) is the primary project health indicator. Each project reports RAG across four dimensions: `ragOverall`, `ragCost`, `ragSchedule`, `ragPerformance`.

**The Watermelon Problem:** A project can appear GREEN on the outside (reported overall RAG) while being RED on the inside (calculated from EVM data). This is called "optimism bias" or a "watermelon" project — green on the surface, red inside.

The `reconciler.json` file is specifically designed to detect this. Key fields:
- `reportedRagOverall` vs `calculatedRagCost` / `calculatedRagSchedule` — compare these
- `credibilityDelta` — `HIGH` means significant gap between what is reported and what the data shows
- `credibilityScore` — 0–100, where low scores indicate poor evidence quality or reporting inconsistency
- `flags[]` — specific UNDERREPORTING or OVERREPORTING flags with severity ratings
- `independentVerificationDeployed` — whether an independent reviewer is on the project

**Example from data:** PRJ-A01 (AJAX-VIS) has `reportedRagOverall: "AMBER"` but `calculatedRagSchedule: "RED"` with SPI 0.72 and 287 days slippage. The reconciler flags this as `credibilityDelta: "HIGH"` with credibilityScore of 25. This is a classic watermelon.

In the galaxy visualisation, the reconciler credibility score should influence node appearance — a low-credibility node should show a visual warning indicator independent of its reported RAG colour.

---

## 4. Ensemble Forecasting — Core Methodology

### Why Ensemble Forecasting?

Traditional project forecasting gives a single completion date or cost figure. This is misleading because it implies false certainty. Ensemble forecasting, borrowed from meteorological modelling, runs multiple simulations with varied starting conditions to produce a *range* of plausible futures expressed as probability distributions.

The key insight from the APM/MSP methodology: **the goal is not to predict the future precisely, but to understand the project's predisposition to variance** — how likely it is to deteriorate, and in what direction.

### The Three-Forecast Ensemble

The dashboard combines three independent forecast methods:

#### Forecast A — Pattern Archetype Matching (Weight: 40%)

Every project follows recognisable performance trajectories seen across thousands of defence programmes. Nine archetypes are defined:

| Archetype | CPI Behaviour | Variance | Typical Cause |
|---|---|---|---|
| `STEADY_GREEN` | Flat, high (~1.0) | Low (±0.02) | Well-managed, stable scope |
| `GRADUAL_DECLINE` | Slow downward slope (−0.005/month) | Widening | Scope creep, resource erosion |
| `SUDDEN_SHOCK` | Sharp step-down, then flat | Medium | Supplier failure, technical discovery |
| `RECOVERY` | Upward trend (+0.004/month) | Narrowing | Recovery plan working |
| `VOLATILITY` | Random walk | High (±0.08) | Unstable requirements, frequent changes |
| `CHRONIC_AMBER` | Flat ~0.88, never recovers | Low | Structural underperformance, trapped |
| `CATASTROPHIC` | Steep decline (−0.015/month) | Very high | Programme in crisis |
| `LATE_STAGE_SLIP` | Cost stable, schedule worsens | Medium | Integration/test problems |
| `EARLY_RECOVERY` | Fast improvement then plateau | Low | Intervention worked |

Each project in `forecasts.json` has a `patternMatch.scores` object with similarity values (0–1) against all nine archetypes. The ensemble blends the canonical trajectories weighted by these similarity scores.

**Implementation note:** The `patternMatch.bestMatch` field gives the dominant archetype, but the full `scores` object must be used for the blend — a project can be 84% RECOVERY and 42% VOLATILITY simultaneously, producing a blended trajectory with both characteristics.

#### Forecast B — Monte Carlo EAC Projection (Weight: 35%)

Each project's `forecasts.json` record contains a `monteCarlo` object:
```json
{
  "cpi":  { "p50": 0.86, "p80": 0.84, "p90": 0.83 },
  "cost": { "budget": 30.5, "p50": 35, "p80": 36, "p90": 37,
            "overrunP50": 5, "overrunP80": 6, "overrunP90": 7 },
  "slipMonths": { "p50": 3.33, "p80": 3.33, "p90": 3.33 }
}
```

These P50/P80/P90 values were generated by running 10,000 Monte Carlo iterations using probability distributions fitted to the project's cost and schedule variance history. They represent:
- **P50:** 50% probability of achieving this or better — the "central case"
- **P80:** 80% probability — the "realistic case" used for UK Treasury reporting
- **P90:** 90% probability — the "pessimistic/stress case"

To construct a continuous fan chart from these three points, fit a log-normal distribution solving for μ (mean) and σ (standard deviation) from the P50 and P80 values, then verify against P90.

#### Forecast C — Trend Extrapolation with Bootstrap Uncertainty (Weight: 25%)

Each project has `cpiLinSlope` (monthly trend) and `cpiLinR2` (coefficient of determination, 0–1):
- **High R²** (>0.6): Strong trend — extrapolate with narrow confidence bands
- **Medium R²** (0.3–0.6): Moderate trend — wider bands
- **Low R²** (<0.3): Volatile — very wide bands, trend is unreliable

The `monthlyActualProfile` array in `financials.json` provides the residual series for bootstrap resampling. Generate 1,000 resamples with replacement; each produces a plausible future path. The P50/P80/P90 of those 1,000 paths gives the uncertainty envelope.

### Ensemble Combination

```
ensembleCPI(t) = 0.40 × forecastA(t) + 0.35 × forecastB(t) + 0.25 × forecastC(t)
```

Uncertainty grows with time horizon. Add a `σ_divergence(t)` term that increases linearly with months into the future to represent "known unknowns" that accumulate.

### Probability of RED

The key output for the galaxy visualisation is not just the forecast CPI value, but the **probability that the project will cross the RED threshold** at each future month:

```
P(RED at month t) = P(ensembleCPI(t) < 0.85)
```

This probability drives:
- The intensity of the "dawn of trouble" warning glow on nodes
- The colour of future-mode node rendering (blend from current colour toward red)
- The RAG forecast heatmap in the detail panel

---

## 5. Portfolio-Level Forecasting

The `forecasts.json` file contains a `portfolio` section with:
- `baseCase[]` — month-by-month forecast of GREEN/AMBER/RED project counts at P50
- `stressed[]` — same at P80/P90
- `totalEac`, `totalEacP80`, `totalEacP90` — portfolio total cost at each percentile

These are pre-computed aggregations. For the galaxy visualisation, they drive:
- The overall nebula/background colour of the scene
- The portfolio-level fan chart in the top-level (Level 1) view
- The "portfolio stress test" mode when the user selects P90 on the temporal slider

---

## 6. Risk Management

`risks.json` contains 119 risk register entries. Key fields:

| Field | Meaning |
|---|---|
| `probability` | 1–5 scale (1=rare, 5=almost certain) |
| `impact` | 1–5 scale (1=negligible, 5=catastrophic) |
| `preScore` | probability × impact before mitigation |
| `postScore` | probability × impact after mitigation |
| `trend` | INCREASING / STABLE / DECREASING |
| `proximity` | Immediate / Near-term / Long-term |
| `response` | Mitigate / Accept / Transfer / Avoid |
| `ragRating` | High / Medium / Low |

**Risk scoring in the galaxy:** Node size or pulse rate for risk nodes should reflect `preScore` (the raw exposure before mitigation). The `trend` field drives animation — INCREASING risks should have an intensifying pulse.

**Risk contagion:** Risks with `category: "Supply Chain"` or `category: "Technical"` have the highest cross-project contagion potential. When a supplier is RED (see `suppliers.json`), all projects with that `supplierId` inherit elevated risk exposure.

---

## 7. Supplier Health & Dependency

`suppliers.json` contains prime contractor records. Key fields for the galaxy:

| Field | Meaning | Galaxy Use |
|---|---|---|
| `ragOverall` | Supplier health RAG | Supplier node colour |
| `financialHealthScore` | 0–100 composite score | Supplier node size modifier |
| `performance.deliveryOnTime` | % on-time delivery | Edge line opacity |
| `geopoliticalRiskScore` | 1–10 exposure score | Warning pulse on supplier node |
| `financialAlert` | Narrative alert if RED | Tooltip content |
| `geopoliticalAlert` | ITAR/supply chain alert | Warning badge |

**Critical supplier situation:** BAE Systems (`SUP-BAE`) currently has `ragOverall: "RED"` with `financialAlert` noting £2.3bn at risk across 9 programmes. This is the highest-priority contagion risk in the portfolio. All projects with `supplierId: "SUP-BAE"` should show elevated risk indicators regardless of their own reported RAG.

---

## 8. Assurance & Independent Review

`assurance-coverage.json` maps projects to assurance products across domains (Cost & Financial Management, Schedule Management, Risk Management, etc.). Key concepts:

- **coverageRatio:** Products deployed / products available. Low ratio = poor assurance coverage
- **gapScore:** Risk-adjusted coverage gap. High gapScore = high-risk project with low oversight
- **status:** "High Gap" / "Moderate Gap" / "Adequate"

`assurance-findings.json` contains specific findings from IPA Gateway Reviews and internal assurance. Finding types: `Good Practice`, `Recommendation`, `Must-Do Action`. The `isRecurring` field is significant — a recurring finding means the project has been told about this problem before and not fixed it.

In the galaxy visualisation, assurance coverage gaps are a secondary health signal — a project can have GREEN CPI/SPI but poor assurance coverage, meaning we have low confidence in the reported data.

---

## 9. Benefits Management

`benefits.json` contains benefit realisation records. Key concepts:

- **BCR (Benefit Cost Ratio):** forecastValueM / project budget. BCR > 1.5 is considered good for UK defence
- **NPV (Net Present Value):** Negative NPV is common for defence — military capability has non-financial value
- **leadIndicator / leadIndicatorValue:** An early signal of whether the benefit will be achieved (e.g., test milestone completion rate). If `leadIndicatorValue` is significantly below `leadIndicatorTarget`, the benefit is at risk
- **lagIndicator:** The final proof of benefit delivery (e.g., operational capability declaration)
- **msTheme:** Maps to MSP benefit categories: Vision / Business Case / Benefits Management

Benefits nodes in the galaxy represent the *purpose* of the investment. A project with strong EVM performance but low benefit lead indicator is doing the work efficiently but heading in the wrong direction.

---

## 10. HR & Resource Management

`hr-persons.json` contains ~340 staff records. Key fields:

- `function`: Commercial / Project Controls Finance / Project Controls Scheduling / Project Controls Risk / Engineering / Engineering Safety / Project Delivery / Project Security / Business Support
- `utilisation`: 0.0–1.0 (1.0 = fully utilised)
- `assignedProjectIds[]`: Projects this person works on
- `fte` + `allocatedFte`: People assigned to 3+ projects with high utilisation are a single-point-of-failure resource risk

**Resource conflict detection:** A person appearing in `assignedProjectIds` for 3 or more projects simultaneously, with `utilisation: 1.0`, is over-committed. These individuals represent a hidden contagion risk — if one project demands more of their time, other projects degrade. This should be surfaced as a yellow "resource conflict" edge in the galaxy.

---

## 11. Temporal Snapshots

`temporal-snapshots.json` (42,000 lines) contains the historical RAG record for every project across 24 months. Structure:

```json
{
  "month": "2024-03",
  "byPattern": {
    "RECOVERY": [ { "id": "PRJ-056", "shortName": "010-CYBE3", "rag": "GREEN" } ],
    "GRADUAL_DECLINE": [ ... ]
  }
}
```

This is the ground truth for the temporal slider's "past" mode. When the slider is dragged into the past, every node's colour should come from this dataset for the selected month.

**Important for ensemble validation:** Use this data to back-test the ensemble engine. Find projects that transitioned from GREEN → AMBER → RED historically and verify that the ensemble, run from 6 months prior to each transition, would have assigned a materially higher `P(RED)` than for projects that stayed GREEN. This is the proof that the ensemble is working.

---

## 12. Key Terminology Quick Reference

| Term | Meaning |
|---|---|
| **SRO** | Senior Responsible Owner — accountable for programme success |
| **PM** | Project Manager — day-to-day delivery responsibility |
| **KDP** | Key Decision Point — formal governance gate |
| **IPA** | Infrastructure and Projects Authority — UK independent review body |
| **TRL** | Technology Readiness Level — 1 (concept) to 9 (proven in operation) |
| **NCR** | Non-Conformance Report — formal record of a defect or failure |
| **RDEL/CDEL** | Resource DEL / Capital DEL — UK Treasury budget classifications |
| **IOC/FOC** | Initial / Full Operating Capability — milestone types |
| **PDR/CDR** | Preliminary / Critical Design Review — engineering milestone types |
| **FAT/SAT** | Factory / Site Acceptance Test — delivery milestone types |
| **Cat A/B/C** | Project complexity category (A=most complex, C=least) |
| **FFP/FPI/CPIF/CPFF/T&M** | Contract types: Firm Fixed Price / Fixed Price Incentive / Cost Plus Incentive Fee / Cost Plus Fixed Fee / Time & Materials |
| **VAC** | Variance At Completion — projected over/underspend |
| **EAC** | Estimate At Completion — forecast total cost |
| **BAC** | Budget At Completion — original approved budget |
| **WIP** | Work In Progress |
| **Optimism Bias** | Systematic tendency to underestimate costs and overestimate schedule performance, particularly in early phases |
| **Watermelon** | A project reporting GREEN overall while RED on underlying metrics |
| **Reference Class Forecasting** | Using outcomes from analogous past programmes to condition current forecasts — counters optimism bias |

---

## 13. Data File Index

| File | Records | Primary Key | Purpose |
|---|---|---|---|
| `projects.json` | 100 | `id` | Core project attributes, RAG, EVM indices |
| `programmes.json` | 20 | `id` | Programme groupings, SRO, CADMID phase |
| `strategic-objectives.json` | 6 | `id` | Top-level portfolio strategy |
| `forecasts.json` | 100 projects + portfolio | `projectId` | Ensemble inputs: patterns, Monte Carlo, 12-month forward |
| `financials.json` | 100 | `projectId` | Full EVM data, monthly profiles, EAC/VAC |
| `milestones.json` | 153+ | `id` | Baseline vs. forecast dates, slippage, critical path |
| `risks.json` | 119 | `id` | Risk register: probability, impact, trend, response |
| `suppliers.json` | 12 | `id` | Prime contractor health, performance, geopolitical risk |
| `benefits.json` | 23 | `id` | Benefit realisation: BCR, NPV, lead/lag indicators |
| `hr-persons.json` | ~340 | `id` | Staff allocations, utilisation, cross-project assignments |
| `assurance-coverage.json` | — | `projectId` | IPA/internal assurance product coverage gaps |
| `assurance-findings.json` | 8+ | `id` | Specific review findings, recurring issues |
| `reconciler.json` | 100 | `projectId` | Reported vs. calculated RAG; credibility scoring |
| `temporal-snapshots.json` | 24 months | `month` | Historical RAG by project — feeds time-travel slider |

---

*End of methodology-reference.md*
*Source: Defence Acquisition PM Dashboard — APM/MSP Knowledge Repository (NotebookLM)*
*Generated for Claude Code context: defence-galaxy-dashboard project*

---

## 14. Business Case Governance — Approvals, Ceilings & Review Notes

This is one of the most important — and previously missing — governance layers in the data model. Every project in the portfolio operates within a formally approved business case that defines its maximum authorised cost and schedule. Understanding this layer is essential for correctly interpreting project health.

### The Business Case Hierarchy

UK defence projects go through progressive business case approvals tied to CADMID gates:

| Business Case Type | Typical Gate | What Gets Approved |
|---|---|---|
| **Initial Gate Business Case** | KDP A/B | Concept viability; indicative cost range |
| **Outline Business Case (OBC)** | KDP B/C | Preferred option; cost envelope; initial schedule |
| **Full Business Case (FBC)** | KDP D (Main Gate) | Full production commitment; firm cost ceiling; contracted schedule |

The **Full Business Case** at Main Gate (KDP D) is the binding approval. It sets the **Approved Cost Ceiling** — the maximum the project is authorised to spend without seeking additional approval.

### Approving Authorities

The authority level required depends on project size and complexity:

| Authority | Typical Threshold |
|---|---|
| **SRO Delegated Authority** | Minor Cat C projects; changes within tolerance |
| **DE&S Investment Board** | Cat B projects; mid-tier approvals |
| **IAC (Investment Approvals Committee)** | Cat A projects; projects >£100M |
| **IAC with HMT Oversight** | Major programmes; projects >£500M |
| **Ministers / HM Treasury** | Programmes of national strategic significance |

### Cost Ceiling & Headroom

The `approvedCostCeilingM` field is the hard boundary set at business case approval. It is typically set above the BAC (budget baseline) to incorporate approved contingency and risk provision.

```
headroomM    = approvedCostCeilingM − currentEacM
headroomPct  = (headroomM / approvedCostCeilingM) × 100
```

**Headroom is the single most important early warning signal** that the data previously lacked entirely. A project with:
- CPI = 0.93 (AMBER) but headroomPct = 12% → manageable, still within ceiling
- CPI = 0.93 (AMBER) but headroomPct = −4% → already breached, Review Note required regardless of EVM performance

### Tolerance Bands

Within the approved business case, SROs have delegated authority to manage within tolerance bands without returning for re-approval:
- **Cost tolerance** (e.g., 10% for Cat A): SRO can approve cost changes up to this % of ceiling without escalation
- **Schedule tolerance** (e.g., 90 days for Cat A): SRO can approve slippage within this band

Changes *outside* tolerance bands must go back to the approving authority — triggering a Review Note process.

### Review Notes

A **Review Note** is the formal mechanism for seeking approval to exceed the business case boundary. It is NOT an admission of failure — legitimate scope additions, unforeseen technical challenges, and regulatory changes all legitimately require Review Notes.

| `reviewNoteStatus` | Meaning | Risk Level |
|---|---|---|
| `NONE` | Within ceiling — no action needed | Normal |
| `IN_PREPARATION` | Team building the submission — breach identified but not yet escalated | Elevated |
| `SUBMITTED` | Formally with approving authority — outcome uncertain | High |
| `APPROVED` | New ceiling granted — project can continue | Resolved (new baseline) |

**Important:** A Review Note that is `SUBMITTED` but not yet `APPROVED` represents an unresolved governance situation. The project is technically operating outside its authorised parameters until approval is granted. This is a distinct risk signal that should appear in the galaxy view independently of RAG status.

### Portfolio Snapshot (from `business-cases.json`)

| Breach Status | Count | Meaning |
|---|---|---|
| COMFORTABLE | 17 | >15% headroom — well within ceiling |
| WATCH | 36 | 5–15% headroom — trajectory to monitor |
| WARNING | 7 | <5% headroom — approaching ceiling |
| BREACHED | 20 | EAC marginally exceeds ceiling |
| BREACHED_MATERIAL | 20 | EAC materially exceeds ceiling |

40 of 100 projects (40%) are operating beyond their approved business case ceiling — a significant governance exposure across the portfolio.

### Key Insight for the Galaxy Visualisation

Business case breach status and RAG status are **orthogonal signals** that must both be visible:

| RAG | Breach Status | Meaning |
|---|---|---|
| GREEN | COMFORTABLE | Healthy — performing well within approved envelope |
| GREEN | BREACHED | **Hidden risk** — performing efficiently but beyond approved authority |
| AMBER | WARNING | Double pressure — performance declining AND approaching ceiling |
| RED | BREACHED_MATERIAL | Crisis — Review Note urgently required |
| AMBER | SUBMITTED | Governance risk — awaiting approval decision, outcome uncertain |

The galaxy node should carry a **secondary indicator** (a ring, badge, or halo overlay) for breach status that is visually distinct from the primary RAG colour. A green node with a breach ring is a fundamentally different animal from a clean green node.

### Data Fields in `business-cases.json`

| Field | Type | Description |
|---|---|---|
| `approvedCostCeilingM` | £M | Hard ceiling set at business case approval |
| `approvedScheduleEnd` | date | Approved FOC/delivery date from business case |
| `currentForecastEnd` | date | Current forecast completion (approved end + slip) |
| `headroomM` | £M | Ceiling minus EAC (negative = breached) |
| `headroomPct` | % | Headroom as % of ceiling |
| `breachStatus` | enum | COMFORTABLE / WATCH / WARNING / BREACHED / BREACHED_MATERIAL |
| `costTolerancePct` | % | SRO delegation band for cost changes |
| `scheduleToleranceDays` | days | SRO delegation band for schedule changes |
| `reviewNoteStatus` | enum | NONE / IN_PREPARATION / SUBMITTED / APPROVED |
| `reviewNoteValueM` | £M | Value of the Review Note uplift being sought |
| `reviewNoteReason` | string | Narrative explanation for the breach |
| `reviewNoteTargetApprovalDate` | date | When approval is expected |
| `scopeChanges[]` | array | History of approved scope/cost/schedule changes |
| `cumulativeScopeChangeCostM` | £M | Total cost of all scope changes since approval |

---

*Section 14 added 2026-02-17 — business-cases.json generated covering all 100 projects*
