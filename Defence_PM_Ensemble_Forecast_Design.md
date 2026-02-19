# Defence PM Dashboard — Ensemble Forecast: Design & Build Plan

**Source Reference: NotebookLM — "Defence Acquisition PM Dashboard - APM/MSP Knowledge Repository" (45 sources)**
**Date: February 2026 | Primary Development Tool: Claude Code**

---

## 1. Executive Summary

This document describes the full design and build approach for a **Defence Programme Management Dashboard** featuring an **Ensemble Forecast Engine** covering both cost and schedule dimensions. The application is built from scratch, ingests data from local Excel/CSV files, and is developed using **Claude Code** as the primary development agent operating against the local project directory at `C:\Users\jonat\Documents\defence-pm-dashboard`.

The Ensemble Forecast approach is grounded directly in your NotebookLM knowledge repository, which explicitly describes ensemble forecasting as a *"next-generation technique borrowed from meteorology"* that runs **multiple simulations with varied initial conditions** to produce a spectrum of potential programme outcomes — moving beyond single-point estimates that introduce optimism bias.

---

## 2. What "Ensemble Forecast" Means for This Application

In standard PM practice, a project manager produces one forecast: *"This programme will complete by Q3 at £450M."* That single-point estimate is demonstrably vulnerable to optimism bias — a recognised problem in UK MoD programmes.

An **Ensemble Forecast** runs **four independent forecast models simultaneously**, each using different methodologies and assumptions, then synthesises their outputs into a **probability distribution with confidence bands**:

| Model | Method | What It Captures |
|---|---|---|
| **M1 — EVM Projection** | CPI/SPI-based Estimate at Completion | Current performance efficiency extended forward |
| **M2 — Risk-Adjusted Monte Carlo** | 1,000–5,000 iterations sampling the risk register | Combined effect of all quantified risk events |
| **M3 — Parametric / Analogue** | Historical programme benchmarks | Independent external reference class |
| **M4 — Expert Elicitation** | Three-point estimates (optimistic/likely/pessimistic) | Human judgement with structured uncertainty |

The **Ensemble Synthesiser** combines all four using a weighted mean formula:

```
Ensemble Output = Σ(model_weight × model_P50) / Σ(weights)
```

This produces not a single date or cost figure, but a **confidence band**: P10 (optimistic bound), P50 (median), P80 (conservative), and P90 (contingency level) — directly matching MoD QRA standards.

**The critical insight the ensemble adds beyond any single model:** when models diverge significantly from each other, the dashboard flags this as a *"Model Divergence Alert"* — a strong signal that programme assumptions are contested and executive attention is required.

---

## 3. Technology Stack (Built from Scratch)

Directly derived from your NotebookLM knowledge repository recommendation:

```
Frontend Framework:   Next.js 14 (App Router) + React + TypeScript
Styling:              Tailwind CSS + shadcn/ui components
Charting:             Recharts (S-curves, fan charts, confidence bands)
Schema Validation:    Zod (type-safe data enforcement at ingestion)
Data Parsing:         PapaParse (CSV ingestion) + xlsx (Excel files)
Ensemble Engine:      TypeScript core + Python microservice (Monte Carlo)
Python Stack:         FastAPI + NumPy + SciPy + Pandas
Development Agent:    Claude Code (CLI, operating in project directory)
```

**Why Next.js + Python rather than one stack?**
The frontend (Next.js/TypeScript) handles the dashboard UI, data rendering, RAG logic, and EVM calculations — fast, type-safe, runs in the browser. The Python microservice is reserved exclusively for the computationally intensive Monte Carlo simulation (Model M2), which runs thousands of iterations and is best served by NumPy's vectorised random sampling. Claude Code manages both layers simultaneously within a single monorepo.

---

## 4. Application Architecture

```
defence-pm-dashboard/
├── app/                              # Next.js App Router
│   ├── page.tsx                      # Tier 1: Executive Portfolio View
│   ├── project/[id]/page.tsx         # Tier 2: Programme Drill-Down
│   └── api/
│       ├── projects/route.ts
│       ├── financials/route.ts
│       ├── risks/route.ts
│       └── ensemble/route.ts         # Calls Python MC service
│
├── components/
│   ├── ui/                           # shadcn/ui base components
│   └── dashboard/
│       ├── PortfolioHeatmap.tsx
│       ├── RAGSummary.tsx
│       ├── SCurveChart.tsx
│       ├── EnsembleFanChart.tsx      # THE KEY COMPONENT
│       ├── ModelDivergenceAlert.tsx
│       ├── RiskMatrix.tsx
│       └── GanttTimeline.tsx
│
├── lib/
│   ├── evm-calculator.ts             # CPI, SPI, EAC, VAC, CV, SV
│   ├── rag-logic.ts                  # Automated RAG per APM/MoD standards
│   └── ensemble/
│       ├── types.ts                  # Shared ForecastModel interface
│       ├── evm-model.ts              # M1 — EVM Projection
│       ├── parametric-model.ts       # M3 — Analogue Benchmarks
│       ├── elicitation-model.ts      # M4 — Expert Three-Point
│       └── synthesiser.ts            # Weighted mean + divergence score
│
├── data/
│   ├── schemas/                      # TypeScript interfaces + Zod schemas
│   ├── mock/                         # projects.json, risks.json (test data)
│   └── loaders/                      # File reading utilities
│
├── python-services/
│   └── monte-carlo/
│       ├── main.py                   # FastAPI POST /simulate endpoint
│       ├── simulator.py              # NumPy Monte Carlo engine (M2)
│       └── requirements.txt
│
└── public/
    └── templates/
        ├── project-data-template.csv
        ├── financial-data-template.csv
        └── risk-register-template.csv
```

---

## 5. The Ensemble Forecast Engine — Technical Detail

### 5.1 Shared TypeScript Interface

Every model conforms to a common contract, enabling the synthesiser to combine outputs cleanly:

```typescript
// lib/ensemble/types.ts

export interface ProjectInputs {
  bcws: number[]                    // Budgeted Cost of Work Scheduled (monthly)
  bcwp: number[]                    // Earned Value (monthly actuals)
  acwp: number[]                    // Actual Cost (monthly actuals)
  bac: number                       // Budget at Completion
  baselineEndDate: Date
  currentDate: Date
  riskRegister: RiskItem[]
  threePointEstimates?: ThreePointEstimate[]   // M4 input
  analogueProgrammes?: AnalogueBenchmark[]     // M3 input
}

export interface ForecastResult {
  modelName: string
  weight: number                    // Confidence weight in ensemble (0-1)
  costForecast: {
    p10: number; p50: number; p80: number; p90: number
  }
  scheduleForecast: {
    p10: Date; p50: Date; p80: Date; p90: Date
  }
  narrative: string                 // Human-readable explanation for PMO
}

export interface EnsembleOutput {
  models: ForecastResult[]
  synthesised: {
    cost: { p10: number; p50: number; p80: number; p90: number }
    schedule: { p10: Date; p50: Date; p80: Date; p90: Date }
  }
  divergenceScore: number           // 0-1; above 0.30 triggers alert
  ragStatus: 'GREEN' | 'AMBER' | 'RED'
}
```

### 5.2 Model M1 — EVM Projection

Uses the standard MoD/APM formula: EAC = BAC / CPI

```typescript
// lib/ensemble/evm-model.ts
export function runEVMModel(inputs: ProjectInputs): ForecastResult {
  const cpi = sumArray(inputs.bcwp) / sumArray(inputs.acwp)
  const spi = sumArray(inputs.bcwp) / sumArray(inputs.bcws)
  const eacCost = inputs.bac / cpi
  const scheduleSlipDays = deriveScheduleSlip(spi, inputs.baselineEndDate)
  // Uncertainty envelope: +-10% around EAC for P10/P80, +-18% for P90
  return buildForecastResult('EVM Projection', 0.30, eacCost, scheduleSlipDays)
}
```

Weight is 0.30. This weight reduces adaptively when fewer than 3 months of actuals are available (immature CPI is unreliable).

### 5.3 Model M2 — Risk-Adjusted Monte Carlo (Python)

```python
# python-services/monte-carlo/simulator.py
import numpy as np
from scipy.stats import beta as beta_dist

def pert_sample(minimum, most_likely, maximum, samples=5000):
    """PERT distribution via scaled beta distribution."""
    mu = (minimum + 4 * most_likely + maximum) / 6
    sigma = (maximum - minimum) / 6
    alpha = ((mu - minimum) / (maximum - minimum)) * (
             (mu - minimum) * (maximum - mu) / sigma**2 - 1)
    beta = alpha * (maximum - mu) / (mu - minimum)
    return minimum + beta_dist.rvs(alpha, beta, size=samples) * (maximum - minimum)

def run_monte_carlo(risk_register: list, bac: float, iterations: int = 5000):
    cost_outcomes = np.zeros(iterations)
    schedule_outcomes = np.zeros(iterations)

    for risk in risk_register:
        fires = np.random.random(iterations) < risk['probability']
        cost_impacts = pert_sample(risk['cost_min'], risk['cost_likely'],
                                   risk['cost_max'], iterations)
        sched_impacts = pert_sample(risk['sched_min'], risk['sched_likely'],
                                    risk['sched_max'], iterations)
        cost_outcomes += fires * cost_impacts
        schedule_outcomes += fires * sched_impacts

    total_cost = bac + cost_outcomes
    return {
        'cost': percentiles(total_cost),           # P10, P50, P80, P90
        'schedule': percentiles(schedule_outcomes)
    }
```

### 5.4 Model M3 — Parametric / Analogue

```typescript
// lib/ensemble/parametric-model.ts
export function runParametricModel(inputs: ProjectInputs): ForecastResult {
  const costRatios = inputs.analogueProgrammes!.map(a => a.actualCost / a.approvedCost)
  const p10 = percentile(costRatios, 10) * inputs.bac
  const p50 = percentile(costRatios, 50) * inputs.bac
  const p80 = percentile(costRatios, 80) * inputs.bac
  const p90 = percentile(costRatios, 90) * inputs.bac
  return buildForecastResult('Parametric Analogue', 0.20, {p10, p50, p80, p90}, ...)
}
```

### 5.5 Model M4 — Expert Elicitation

```typescript
// lib/ensemble/elicitation-model.ts
export function runElicitationModel(inputs: ProjectInputs): ForecastResult {
  // PERT weighted mean: (min + 4*likely + max) / 6
  const pertMean = inputs.threePointEstimates!.reduce((sum, e) =>
    sum + (e.costMin + 4 * e.costLikely + e.costMax) / 6, 0)
  const pertStdDev = inputs.threePointEstimates!.reduce((sum, e) =>
    sum + (e.costMax - e.costMin) / 6, 0)
  return buildForecastResult('Expert Elicitation', 0.20,
    buildPERTBand(pertMean, pertStdDev), ...)
}
```

### 5.6 Ensemble Synthesiser

```typescript
// lib/ensemble/synthesiser.ts
export function synthesiseEnsemble(models: ForecastResult[]): EnsembleOutput {
  const totalWeight = models.reduce((sum, m) => sum + m.weight, 0)

  // Weighted mean: Sigma(w*v) / Sigma(w)
  const synthesisedP50 = models.reduce((sum, m) =>
    sum + (m.weight * m.costForecast.p50), 0) / totalWeight

  // Divergence = coefficient of variation of model P50s
  const p50s = models.map(m => m.costForecast.p50)
  const stdDev = Math.sqrt(p50s.reduce((sum, v) =>
    sum + Math.pow(v - synthesisedP50, 2), 0) / p50s.length)
  const divergenceScore = stdDev / synthesisedP50

  return {
    models,
    synthesised: {
      cost: buildSynthesisedBand(models, 'cost', totalWeight),
      schedule: buildSynthesisedBand(models, 'schedule', totalWeight),
    },
    divergenceScore,  // >0.30 triggers Model Divergence Alert
    ragStatus: deriveRAGFromEnsemble(models)
  }
}
```

### 5.7 RAG Logic (MoD/APM Standard)

```typescript
// lib/rag-logic.ts
export function computeRAG(cpi: number, spi: number): 'GREEN' | 'AMBER' | 'RED' {
  if (cpi >= 0.95 && spi >= 0.95) return 'GREEN'   // Within +/-5% tolerance
  if (cpi >= 0.85 && spi >= 0.85) return 'AMBER'   // 5-15% outside tolerance
  return 'RED'                                       // >15% outside tolerance
}
// Overall RAG = worst of: cost RAG, schedule RAG, performance RAG
```

---

## 6. CSV/Excel Data Ingestion Pipeline

### 6.1 Required Input Files (Templates Provided in /public/templates/)

**project-data.csv** — Programme master record
```
ProjectID, Name,  Phase,         SRO,       PM,        Category, BAC,       BaselineEndDate, ReportedRAG
PRJ001,    TITAN, Demonstration, Brig Smith, Maj Jones, A,        450000000, 2027-03-31,      AMBER
```

**financial-data.csv** — Monthly EVM data, one row per month per project
```
ProjectID, Month,   BCWS,     BCWP,     ACWP
PRJ001,    2026-01, 12500000, 11800000, 13200000
```

**risk-register.csv** — Individual risk events for Monte Carlo
```
ProjectID, RiskID, Description,        Probability, CostMin, CostLikely, CostMax,  SchedMin, SchedLikely, SchedMax
PRJ001,    R001,   Supply chain delay, 0.35,        500000,  2000000,    5000000,  30,       60,          120
```

### 6.2 Ingestion with Zod Validation

```typescript
// lib/csv-parser.ts
const FinancialRowSchema = z.object({
  ProjectID: z.string().min(1),
  Month: z.string().transform(s => new Date(s)),
  BCWS: z.coerce.number().positive(),
  BCWP: z.coerce.number().positive(),
  ACWP: z.coerce.number().positive(),
})

export async function ingestFinancialCSV(file: File) {
  return new Promise(resolve => {
    Papa.parse(file, {
      header: true,
      complete: results => {
        const errors: ValidationError[] = []
        const data = results.data.flatMap((row, i) => {
          const result = FinancialRowSchema.safeParse(row)
          if (!result.success) {
            errors.push({ row: i + 2, issues: result.error.issues })
            return []
          }
          return [result.data]
        })
        resolve({ data, errors })
      }
    })
  })
}
```

---

## 7. Key Dashboard Screens

### Screen 1 — Executive Portfolio View (Tier 1)
Which programmes need attention today? Designed for SRO and DE&S senior leadership.

- Portfolio grid of all programmes organised by CADMID phase with RAG badge and CPI/SPI readout
- Aggregate ensemble confidence band across portfolio cost and schedule
- **Model Divergence Alerts panel** — programmes where ensemble models disagree by more than 30%
- **Optimism Bias Detector** — programmes where self-reported GREEN conflicts with calculated CPI below 0.90 (the "watermelon detector" from your NotebookLM source)
- Data freshness indicators per uploaded file

### Screen 2 — Programme Drill-Down (Tier 2)
Root cause analysis and evidence verification for operational PMO.

- **Ensemble Fan Chart** — the centrepiece visualisation. All four model P50 outputs as individual coloured lines, plus shaded confidence band (P10-P90 region). Toggles between cost (GBP millions) and schedule (months from today). Vertical "today" line, horizontal approved baseline.
- **S-Curve** — cumulative PV/EV/AC actuals with ensemble P50 cost forecast continuation as dashed line
- **Risk Matrix** — 5x5 interactive heatmap from risk register
- **Gantt Timeline** — WBS-level schedule with critical path and slippage days
- **Model Divergence Detail** — table of model P50 values with narrative explaining why they differ

### Screen 3 — Data Upload and Management
- Drag-and-drop CSV/Excel upload zone for all three file types
- Real-time Zod validation report with row-level error highlighting
- Data freshness timestamps per file
- Download CSV templates button

---

## 8. Claude Code Build Plan — Ordered Session Sequence

Each session below is a natural language prompt you issue in your terminal at `C:\Users\jonat\Documents\defence-pm-dashboard` with Claude Code running.

**Session 1 — Project Scaffold**
"Create a Next.js 14 TypeScript project with Tailwind CSS and shadcn/ui. Set up the folder structure: /app with route files, /components/dashboard, /lib/ensemble, /data/schemas, /python-services/monte-carlo. Install: recharts, papaparse, zod, xlsx."

**Session 2 — Data Schemas and CSV Templates**
"Create TypeScript interfaces in /data/schemas/: ProjectMaster, FinancialRow, RiskItem, ThreePointEstimate, AnalogueBenchmark, ForecastResult, EnsembleOutput. Create matching Zod schemas. Create three CSV template files in /public/templates/ matching the column definitions in the design doc."

**Session 3 — EVM Calculator and RAG Logic**
"Build lib/evm-calculator.ts with functions: computeCPI, computeSPI, computeEAC (BAC/CPI), computeVAC, computeCV, computeSV. Build lib/rag-logic.ts with GREEN at or above 0.95, AMBER 0.85 to 0.95, RED below 0.85, overall RAG equals worst of cost/schedule/performance. Write Jest unit tests for all functions."

**Session 4 — Ensemble Models M1, M3, M4**
"Build the three TypeScript ensemble models each implementing the ForecastResult return type: evm-model.ts (M1 using CPI-based EAC with uncertainty envelope), parametric-model.ts (M3 using analogue cost ratio percentiles), elicitation-model.ts (M4 using PERT three-point estimates). Write unit tests with mock input data."

**Session 5 — Monte Carlo Python Service**
"Build Python FastAPI service in /python-services/monte-carlo/. In simulator.py implement PERT-distribution Monte Carlo with 5000 iterations vectorised with NumPy. In main.py create POST /simulate endpoint accepting risk register JSON and BAC, returning percentile results. Create requirements.txt. Add /app/api/ensemble/route.ts that calls this service with async loading state."

**Session 6 — Ensemble Synthesiser**
"Build lib/ensemble/synthesiser.ts. Accept array of ForecastResult. Compute weighted mean for P10/P50/P80/P90 using sum(w*v)/sum(w). Calculate divergence score as coefficient of variation of model P50 values. Return full EnsembleOutput with ragStatus. Write unit tests including divergence threshold test at 0.30."

**Session 7 — CSV Ingestion UI**
"Build data upload page at /app/upload/page.tsx with drag-and-drop zone for all three CSV file types. Use PapaParse and Zod schemas. Show validation report table with row numbers, column names, error messages. On success store in React state and show data preview table. Display data freshness timestamps."

**Session 8 — Ensemble Fan Chart Component**
"Build EnsembleFanChart.tsx using Recharts. Props: EnsembleOutput and mode (cost or schedule). Render: shaded AreaChart between P10 and P90, solid P50 ensemble line, four individual model P50 lines in distinct colours with legend, vertical ReferenceLine for today, horizontal ReferenceLine for approved baseline. Tab toggle for cost vs schedule mode."

**Session 9 — S-Curve, Risk Matrix, and Gantt Components**
"Build SCurveChart.tsx as Recharts LineChart showing cumulative BCWS/BCWP/ACWP with ensemble P50 continuation as dashed line. Build RiskMatrix.tsx as 5x5 grid coloured by risk score (green 1-5, amber 6-12, red 15-25) with hover tooltip. Build GanttTimeline.tsx as horizontal bar chart per WBS item showing baseline vs forecast dates with slippage highlighted."

**Session 10 — Portfolio and Drill-Down Pages**
"Build Tier 1 portfolio page at /app/page.tsx: programme cards by CADMID phase with RAG badge, CPI/SPI readout, optimism bias flag when reported RAG conflicts with calculated metrics, and Model Divergence Alerts sidebar. Build Tier 2 drill-down at /app/project/[id]/page.tsx: EnsembleFanChart plus SCurveChart plus RiskMatrix plus GanttTimeline in tabbed layout with programme header showing key metrics."

**Session 11 — Full Integration and End-to-End Test**
"Wire the complete data flow from CSV upload through Zod validation through EVM calculation through all four ensemble models through synthesiser to EnsembleFanChart render. Use mock data in /data/mock/ for integration test. Start Python Monte Carlo service, test the API route, confirm async loading state. Run jest --coverage and fix all failures."

**Session 12 — Defence Theming and Export**
"Apply defence colour palette: dark navy #0D1B2A primary, gold accent #C49A22, white backgrounds. Add CADMID phase badge component. Add confidence readout text (example: 72% confidence delivery within approved baseline). Add export to PDF for the programme drill-down view. Add MoD-style header and footer on exported view."

---

## 9. Resources Needed — Status Checklist

| Resource | Status | Action |
|---|---|---|
| Project directory C:\Users\jonat\Documents\defence-pm-dashboard | Exists | cd here before running `claude` |
| Claude Code installed | Verify | Run `claude --version`; install via `npm install -g @anthropic-ai/claude-code` if needed |
| Node.js version 18 or above | Verify | Run `node --version` |
| Python 3.10 or above | Verify | Run `python --version` — needed for Monte Carlo service |
| NumPy, FastAPI, SciPy | Pending | Installed in Session 5 via requirements.txt |
| Your actual CSV or Excel data files | Pending | Place in /data/raw/ once scaffold is done — or share column names here so schemas match your real data |
| NotebookLM access | Restored | Used as source reference for this document |

---

## 10. What Makes This a True Ensemble — Not Just Four Charts

The distinction between showing four forecasts and a genuine Ensemble Forecast is the synthesiser and divergence intelligence layer.

**Weighted confidence mean.** Models are not weighted equally. EVM (M1) weight reduces when CPI data is immature, meaning fewer than three months of actuals. Monte Carlo (M2) weight increases when the risk register is well-populated and risks are well-quantified. Weights adapt to data quality automatically.

**Divergence score.** When models diverge beyond threshold — coefficient of variation above 0.30 — the system does not simply average them. It surfaces a Model Divergence Alert explaining which models disagree and the likely cause: "EVM projects £420M; Monte Carlo projects £510M — primary driver: R004 Supply Chain risk at 65% probability with £90M tail exposure." This is the PMO's most actionable signal.

**Butterfly effect sensitivity.** Following your NotebookLM source on ensemble methodology, the Monte Carlo runs with varied initial conditions across batches, revealing which specific risks cause the widest outcome spread. These are flagged as the programme's sensitive uncertainties requiring mitigation priority.

**P-values aligned to MoD QRA.** P50 is used as the planning estimate. P80 is the recommended contingency draw-down point. P90 is the maximum contingency provision. This maps directly onto MoD mandatory Quantified Risk Assessment requirements at each CADMID Key Decision Point, meaning ensemble outputs are audit-ready without reformatting.

---

*Document prepared from NotebookLM source: "Defence Acquisition PM Dashboard - APM/MSP Knowledge Repository" (45 sources, last modified 15 Feb 2026) and "Statistics and Probability" (10 sources). To be built using Claude Code at C:\Users\jonat\Documents\defence-pm-dashboard.*
