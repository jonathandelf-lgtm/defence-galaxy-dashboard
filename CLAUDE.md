# CLAUDE.md — Defence Portfolio Galaxy Dashboard
## Specification for Claude Code (Autonomous Build Agent)

> **Working Directory:** `C:\Users\jonat\Documents\defence-pm-dashboard`
> **Primary Runtime:** Claude Code CLI — full file-system read/write access required
> **Design Philosophy:** This is NOT a table-of-contents dashboard. It is a living, navigable universe where every node is a programme, project, supplier or risk — and the user *travels through time* to see that universe evolve.

---

## 1. Vision & Design Reference

### The Galaxy Map Metaphor

The application must feel like the **EVE Online Star Map** or **Elite Dangerous Galaxy Map** — not like a spreadsheet with charts.

From those games, we borrow these design principles:

| Game Feature | Dashboard Equivalent |
|---|---|
| Galaxy → Region → Solar System → Planet | Strategic Objective → Programme → Project → Work Package |
| Star node: colour = security status | Project node: colour = RAG status (green/amber/red) |
| Star node: size = population | Project node: size = budget (£M) |
| Trade route lines | Supplier dependency / shared-resource links |
| Nebula clouds (region colouring) | Programme "halos" grouping member projects |
| Jump distance lines | Risk contagion paths between projects |
| Time-lapse conflict heat maps | Temporal slider: RAG evolution across 24 months past + 12 future |
| Zoom: galaxy → solar system | Zoom: portfolio → programme → project → milestone detail |
| Right-click → "Show Info" | Click node → AI-generated narrative panel |
| Route planner overlay | Critical path dependency chain overlay |

<cite>Inspired by EVE Online's 3D star map (EVE University Wiki) with its seamless zoom from galaxy to solar system level, and Elite Dangerous's ED3D Galaxy Map (Three.js/WebGL, JSON-driven system data, colour-coded by category, clickable info panels).</cite>

The visual language is **dark space aesthetic**: deep navy/black background, glowing node sprites with subtle pulse animations, thin luminous connection lines, minimal chrome UI overlays in the corners. The user feels they are *inside* the data, not looking at a report about it.

---

## 2. Technology Stack

### Frontend
- **React 18 + TypeScript** (Vite build toolchain)
- **Three.js r155** — 3D WebGL scene: nodes, particle halos, connection lines
- **@react-three/fiber + @react-three/drei** — React bindings for Three.js
- **D3.js v7** — Force-directed layout engine for node positioning, fan-chart data transforms
- **Recharts** — 2D fan charts and sparklines in the side-panel overlay
- **Zustand** — lightweight global state (selected node, time index, view level, filter state)
- **Framer Motion** — panel transitions and node hover animations
- **Tailwind CSS** — utility styling for overlay panels

### Backend / Data Layer
- **Node.js 20 + Express** (or pure Vite SSR if preferred)
- Data served from the 14 JSON files in `/data/` — no database required initially
- A **data-assembly layer** (`/src/data/assembler.ts`) pre-processes all JSON into a unified graph model at startup
- **Ensemble forecast engine** (`/src/engine/ensemble.ts`) — pure TypeScript, runs client-side

### Data Files (read from `/data/`)
All 14 source JSON files as provided:
`projects.json`, `programmes.json`, `strategic-objectives.json`, `forecasts.json`,
`milestones.json`, `risks.json`, `suppliers.json`, `financials.json`,
`benefits.json`, `hr-persons.json`, `assurance-coverage.json`, `assurance-findings.json`,
`reconciler.json`, `temporal-snapshots.json`

Plus new enrichment files (see Section 8):
`spatial-coords.json`, `dependencies.json`, `change-requests.json`,
`lessons-learned.json`, `capability-threads.json`, `business-cases.json`

---

## 3. Application Architecture

```
defence-pm-dashboard/
├── data/                          ← All JSON source files (read-only)
│   ├── projects.json
│   ├── ... (14 existing files)
│   └── ... (6 new enrichment files)
├── src/
│   ├── data/
│   │   ├── assembler.ts           ← Unified graph model builder
│   │   ├── types.ts               ← All TypeScript interfaces
│   │   └── loaders.ts             ← JSON file readers
│   ├── engine/
│   │   ├── ensemble.ts            ← Ensemble forecast combiner
│   │   ├── patternMatcher.ts      ← Archetype classification
│   │   ├── monteCarlo.ts          ← P50/P80/P90 fan spread
│   │   └── trendExtrapolator.ts   ← Linear regression + bootstrap
│   ├── scene/
│   │   ├── GalaxyScene.tsx        ← Main Three.js canvas
│   │   ├── NodeMesh.tsx           ← Project/Programme/Supplier nodes
│   │   ├── EdgeLines.tsx          ← Dependency / risk contagion lines
│   │   ├── ProgrammeHalo.tsx      ← Translucent programme grouping clouds
│   │   ├── TemporalParticles.tsx  ← Time-travel particle effects
│   │   └── CameraController.tsx   ← Zoom/pan/orbit controls
│   ├── panels/
│   │   ├── NodeDetailPanel.tsx    ← Right-side info panel (click)
│   │   ├── EnsembleFanChart.tsx   ← P50/P80/P90 fan chart
│   │   ├── TimelineSlider.tsx     ← Temporal navigation control
│   │   ├── FilterHUD.tsx          ← Top-left filter overlays
│   │   ├── AIQueryPanel.tsx       ← "Why is this project at risk?" chat
│   │   └── MiniMap.tsx            ← Bottom-right 2D overview
│   ├── hooks/
│   │   ├── useGalaxyState.ts      ← Zustand store bindings
│   │   ├── useTimeTravel.ts       ← Temporal index management
│   │   └── useEnsemble.ts         ← Forecast computation hook
│   ├── ai/
│   │   └── narrativeEngine.ts     ← Anthropic API calls for explanations
│   └── App.tsx
├── CLAUDE.md                      ← This file
├── PLAN.md                        ← Build plan
└── package.json
```

---

## 4. The Galaxy Scene — Core Visual Model

### 4.1 Three View Levels (Zoom-Activated)

**Level 1 — Universe (Portfolio)**
Camera far-out. Shows 6 Strategic Objective "nebula clouds" as volumetric fog regions. Inside each, programme nodes glow. Project nodes are tiny pinpoints. The overall RAG health of each Strategic Objective determines nebula colour (green/amber/red tint). Total EAC vs. budget as a halo ring saturation effect.

**Level 2 — Galaxy (Programme)**
User zooms into a Strategic Objective nebula. Programme nodes now legible — labelled, sized by total budget. Member project nodes orbit loosely around their programme. Supplier nodes appear as distinct smaller nodes, connected to projects by thin dependency lines. Colour = programme RAG.

**Level 3 — Solar System (Project)**
User zooms into or clicks a project node. Camera transitions to that node as the centrepiece. Milestone nodes orbit like planets — colour/size by status and criticality. Risk nodes orbit at a further radius, pulsing red/amber/green. HR resource nodes (key people) shown at outer orbit. The ensemble forecast fan appears as a translucent cone emanating forward in "time space".

### 4.2 Node Visual Language

| Node Type | Shape | Size Driver | Colour Driver | Pulse? |
|---|---|---|---|---|
| Strategic Objective | Large pulsing sphere | Budget total | RAG status | Slow breathe |
| Programme | Medium sphere | Total budget £M | RAG status | Medium breathe |
| Project | Sphere | Budget £M (log scale) | RAG overall | Fast if RED, none if GREEN |
| Supplier | Octahedron | Project count | Financial health score | Only if ALERT |
| Milestone | Small disc | — | Status (on track/at risk/missed) | Flash if overdue |
| Risk | Tetrahedron | Pre-score | RAG rating | Pulse if High |
| HR/Key Person | Tiny sphere | FTE | Utilisation | None |

### 4.3 Edge Lines (Connections)

- **Supplier dependency:** Project → Supplier (white/silver, animated flow dots)
- **Risk contagion:** Risk → affected Projects (orange dashed, opacity = probability)
- **Programme membership:** Project → Programme (programme colour, low opacity)
- **Shared resource conflict:** Person assigned to 3+ projects (yellow line)
- **Critical path chain:** Milestone → next Milestone (bright white, thick)
- **Benefits dependency:** Project → Benefit node (gold, dotted)

### 4.4 Time Travel — The Temporal Slider

A horizontal scrubber at the bottom of the screen spanning **24 months past → now → 12 months future**. As the user drags:

1. Every node's colour updates from `temporal-snapshots.json` (past) or `forecasts.json` at the selected percentile (future)
2. Node sizes update as budget/EAC changes through time
3. Edge lines appear/disappear as dependencies come online or complete
4. A "date" indicator glows in the top centre
5. **Past mode:** plays back actual data — crystallised, no uncertainty
6. **Present:** current snapshot
7. **Future mode:** the scene enters "ensemble fog" — each node gets a probability halo showing the P50/P80/P90 spread. The user can toggle between "optimistic (P50)", "central (P80)" and "stressed (P90)" view. Uncertainty grows as the slider moves further into the future — nodes blur slightly, their halos widen.

When the slider is in future mode, nodes that are **currently GREEN but forecast to go AMBER or RED** show a warning chevron animation — a slow "dawn of trouble" orange glow creeping in from one side of the node.

---

## 5. Ensemble Forecast Engine

### 5.1 Three Constituent Forecasts

The ensemble combines three independently computed forward projections for each project:

**Forecast A — Pattern Archetype Blend**
Each project has a `patternMatch.scores` object in `forecasts.json` with similarity scores against 9 archetypes. Weight each archetype's canonical CPI/SPI trajectory by its similarity score to produce a blended forward path. The 9 archetypes have pre-defined mean trajectories and variance profiles (hardcoded from defence programme historical baselines in your NotebookLM repository).

Archetypes and their P50 CPI 12-month trajectory characteristics:
- `STEADY_GREEN`: flat ±0.02 variance
- `GRADUAL_DECLINE`: −0.005/month, widening variance
- `SUDDEN_SHOCK`: bimodal — 70% stabilise, 30% accelerate decline
- `RECOVERY`: +0.004/month, narrowing variance
- `VOLATILITY`: random walk, high variance ±0.08
- `CHRONIC_AMBER`: flat mean ~0.88, low variance (trapped)
- `CATASTROPHIC`: −0.015/month, very wide variance
- `LATE_STAGE_SLIP`: cost stable, schedule worsens
- `EARLY_RECOVERY`: fast improvement then plateau

**Forecast B — Monte Carlo EAC Projection**
Use `monteCarlo` object from `forecasts.json` directly. Construct a normal distribution from the P50/P80/P90 values (solve for μ and σ assuming log-normal). Generate 1,000 sample paths. Report P50/P80/P90 of the resulting distribution.

**Forecast C — Trend Extrapolation with Bootstrap Uncertainty**
Use `cpiLinSlope` and `cpiLinR2` from `forecasts.json`. Projects with R² > 0.6 get tighter bootstrap bands. Projects with R² < 0.2 (volatile) get wide bands. Use `monthlyActualProfile` from `financials.json` as the residual series for bootstrap resampling (1,000 resamples with replacement).

**Ensemble Combiner:**
```
ensembleCPI(t) = w_A × forecastA(t) + w_B × forecastB(t) + w_C × forecastC(t)
```
Default weights: w_A = 0.40, w_B = 0.35, w_C = 0.25
Weights are user-configurable in the Filter HUD.

The ensemble uncertainty band at each time point t is:
```
P50 = weightedMean(A.p50, B.p50, C.p50)
P80 = weightedMean(A.p80, B.p80, C.p80) + σ_divergence(t)
P90 = weightedMean(A.p90, B.p90, C.p90) + 1.5×σ_divergence(t)
```
where σ_divergence(t) increases with t to reflect growing uncertainty.

### 5.2 RAG Threshold Conversion
- CPI ≥ 0.95 AND SPI ≥ 0.95 → GREEN
- CPI ∈ [0.85, 0.95) OR SPI ∈ [0.85, 0.95) → AMBER
- CPI < 0.85 OR SPI < 0.85 → RED

These thresholds are configurable. The ensemble produces a **probability of RED** at each future month — this drives the warning glow intensity on future nodes.

### 5.3 Portfolio-Level Ensemble
Aggregate individual project ensembles into portfolio-level fan charts using `forecasts.json` → `portfolio.baseCase` and `portfolio.stressed` arrays. Show total EAC at P50/P80/P90, GREEN/AMBER/RED project count distributions over 12-month horizon.

---

## 6. User Interaction Flows

### 6.1 Navigation
- **Scroll wheel / pinch:** zoom between Level 1 → 2 → 3
- **Click drag:** orbit/pan the 3D scene
- **Double-click node:** zoom camera to that node, open detail panel
- **ESC / back button:** zoom out one level
- **F key:** fly to a searched node (search bar top-right)

### 6.2 Node Detail Panel (Right side, slides in on click)
On clicking any node the panel shows:
- Node name, type, RAG badge
- Ensemble fan chart (CPI, SPI, Cost — P50/P80/P90 over 12 months)
- Pattern archetype badge + similarity score
- Top 3 risks with probability × impact
- Next milestone + days to go
- Key metrics: CPI, SPI, slippageDays, EAC vs. BAC
- Reconciler "credibility flag" if reported RAG ≠ calculated RAG
- **AI Explain button** → calls `narrativeEngine.ts`

### 6.3 AI Query Panel ("Why?" button)
A chat panel that takes the full context of the selected node's data (all fields from all 14 JSON files) and sends it to the Anthropic API with a structured prompt. Example questions the user can ask:
- "Why is this project forecast to go RED in 6 months when it is currently GREEN?"
- "What is the primary driver of cost variance for this project?"
- "Which supplier issues are most likely to impact this project's schedule?"
- "If the BAE Systems financial situation deteriorates further, which projects are most exposed?"

The AI response references specific data fields, archetype patterns, and risk entries to give a grounded, evidence-based answer — not generic commentary.

### 6.4 Temporal Time-Travel
The timeline slider behaviour:
- Dragging LEFT (past): replays `temporal-snapshots.json` — each node snaps to its historical RAG
- Dragging RIGHT (future): nodes transition to ensemble forecast colours; probability halos appear
- **Play button:** auto-advances the slider at 1 second per month — watch the portfolio evolve
- **Scenario mode:** toggle "P50 / P80 / P90" to see optimistic vs. stressed universe

### 6.5 Filter HUD (Top-left overlay)
- Show/hide node types: Projects / Suppliers / Risks / Milestones / Benefits
- Filter by RAG: GREEN only / AMBER+ / RED only
- Filter by Strategic Objective
- Filter by Programme
- Filter by CADMID Phase
- Show/hide edge types: Supplier lines / Risk contagion / Resource conflicts / Critical path
- Ensemble weight sliders (A/B/C weights)

---

## 7. AI Narrative Engine

File: `/src/ai/narrativeEngine.ts`

Uses the Anthropic API (`claude-sonnet-4-5-20250929`) to generate plain-English explanations.

Context sent per request (assembled from the 14 JSON files for the target project):
- Project record (all fields)
- Forecast record: ensemble CPI/SPI, pattern archetype, monteCarlo
- Financial record: VAC, EAC, contingency remaining
- Top 3 risks by score
- Upcoming milestones (next 90 days)
- Supplier record + performance RAG
- Reconciler record: credibility score, any flags, reported vs. calculated RAG delta
- Assurance findings for this project
- HR persons assigned + utilisation

System prompt: *"You are a senior UK defence acquisition analyst. Using only the structured data provided, explain the project's forecast in plain English, referencing specific evidence. Be concise. Use UK English. Do not invent information not present in the data. Structure your response: (1) Current Status, (2) Why the forecast shows [X], (3) Key risks, (4) Recommended action."*

---

## 8. Data Enrichment — New JSON Files Required

The existing 14 files are rich but lack two things needed for the galaxy visualisation: **spatial coordinates** and **richer inter-node connections**. The following new files must be generated.

### 8.1 `spatial-coords.json`
Provides x/y/z coordinates for each node in the 3D scene. These are NOT geographic — they are computed by a D3 force-directed algorithm seeded with programme membership (projects in the same programme cluster together) and strategic objective (programmes in the same SO cluster together). Generate these as synthetic values that produce a visually natural galaxy layout.

```json
{
  "layout": "force-directed-3d",
  "seed": 42,
  "nodes": [
    {
      "id": "PRJ-T01",
      "type": "project",
      "x": 145.3, "y": 32.1, "z": -88.7,
      "programmeCluster": "PGM-001",
      "soCluster": "SO-001"
    }
  ]
}
```

### 8.2 `dependencies.json`
Project-to-project and project-to-supplier dependency edges. Critical for drawing the "trade route" lines and computing risk contagion paths. Example entries covering technology dependencies, shared test facilities, shared supplier single points of failure.

```json
[
  {
    "id": "DEP-001",
    "fromId": "PRJ-T01",
    "fromType": "project",
    "toId": "PRJ-T31",
    "toType": "project",
    "dependencyType": "TECHNOLOGY_FEED",
    "description": "TEMPEST-SIS sensor fusion output feeds into TYPE31-CMS combat management system integration",
    "strength": "HARD",
    "lagDays": 90,
    "riskOfContagion": 0.72
  }
]
```

Dependency types: `TECHNOLOGY_FEED`, `SHARED_SUPPLIER`, `SHARED_TEST_FACILITY`, `SHARED_RESOURCE`, `CONTRACTUAL_MILESTONE`, `INTERFACE_AGREEMENT`, `REGULATORY_APPROVAL`

Target: ~80–120 dependency edges covering the major inter-programme links visible in the programme structure.

### 8.3 `change-requests.json`
A record of formal change proposals, approved changes, and pending changes. This dramatically enriches the AI narrative engine's ability to explain why a project's cost or schedule has moved.

```json
[
  {
    "id": "CR-001",
    "projectId": "PRJ-T01",
    "title": "Radar sensor fusion TRL gap — requirement descope",
    "category": "SCOPE_CHANGE",
    "status": "APPROVED",
    "costImpactM": 23.5,
    "scheduleImpactDays": 45,
    "submittedDate": "2024-09-15",
    "approvedDate": "2024-11-20",
    "approvedBy": "Air Marshal Sir David Hewitt",
    "description": "TRL 5 sensor fusion algorithm does not meet KUR 3. Descope to increment 1 delivery with upgrade path to full capability.",
    "ragImpact": "AMBER_TO_AMBER",
    "linkedRiskId": "RR-001"
  }
]
```

Target: ~150–200 change request records across the 100 projects, spanning approved, pending, and rejected CRs.

### 8.4 `lessons-learned.json`
Cross-project lessons from assurance reviews, IPA Gateway reviews, and programme post-mortems. Powers the AI engine's reference-class reasoning and the "similar programme warning" feature.

```json
[
  {
    "id": "LL-001",
    "sourceProjectId": "PRJ-A01",
    "applicableProjectIds": ["PRJ-T01", "PRJ-T31"],
    "category": "SCHEDULE",
    "title": "Integration testing duration consistently underestimated in Cat A programmes",
    "description": "AJAX programme found that system integration test phases ran 2.3× planned duration due to interface incompatibilities discovered only at integration stage. TRL gap between subsystems was root cause.",
    "recommendation": "Add 60-day integration test buffer for all Cat A programmes with TRL gaps >2 between prime subsystems.",
    "confidenceLevel": "HIGH",
    "sourceProgramme": "AJAX Armoured Vehicle",
    "dateAdded": "2025-01-10"
  }
]
```

Target: ~60–80 lessons covering schedule, cost, supplier, governance, and technology risk themes.

### 8.5 `capability-threads.json`
Maps projects to military capability threads (e.g., "Air Dominance", "Carrier Strike", "Land Manoeuvre"). A project can contribute to multiple threads. This enables the "capability view" mode in the galaxy — colour-coding nodes by which capability they contribute to, rather than by RAG. Reveals cross-programme dependencies invisible in the standard hierarchy.

```json
[
  {
    "threadId": "CT-001",
    "title": "Carrier Strike Group",
    "description": "Full carrier strike capability including F-35B, Type 45 AAW, Type 26 ASW, and support",
    "projectContributions": [
      { "projectId": "PRJ-T01", "contributionWeight": 0.3, "role": "Air Combat" },
      { "projectId": "PRJ-T31", "contributionWeight": 0.8, "role": "Escort" }
    ]
  }
]
```

Target: ~12–15 capability threads with realistic UK defence capability mapping.

---

### 8.6 `business-cases.json` ✅ GENERATED

**This file has already been generated and is ready to use.** It contains 100 records — one per project — capturing the full business case approval lifecycle including cost ceiling, headroom, breach status, and Review Note state.

Key fields per record:

```json
{
  "id": "BC-001",
  "projectId": "PRJ-T01",
  "businessCaseType": "Full Business Case",
  "approvalDate": "2022-04-19",
  "approvingAuthority": "IAC with HMT Oversight",
  "approvedCostCeilingM": 899.6,
  "approvedScheduleEnd": "2026-10-06",
  "currentForecastEnd": "2027-02-28",
  "scheduleHeadroomDays": -145,
  "costTolerancePct": 0.10,
  "scheduleToleranceDays": 90,
  "currentEacM": 934.1,
  "headroomM": -34.5,
  "headroomPct": -3.8,
  "breachStatus": "BREACHED",
  "reviewNoteStatus": "APPROVED",
  "reviewNoteValueM": 46.4,
  "reviewNoteReason": "Regulatory requirement change post-approval requiring design modification",
  "reviewNoteTargetApprovalDate": "2026-05-23",
  "reviewNoteSubmittedDate": "2026-01-05",
  "scopeChanges": [ ... ]
}
```

**`breachStatus` values and their meaning:**

| Value | Meaning | Visual Treatment |
|---|---|---|
| `COMFORTABLE` | >15% headroom remaining | No indicator |
| `WATCH` | 5–15% headroom — trajectory to monitor | Subtle amber ring |
| `WARNING` | <5% headroom — approaching ceiling | Pulsing amber warning badge |
| `BREACHED` | EAC marginally exceeds ceiling (<10% over) | Orange breach indicator |
| `BREACHED_MATERIAL` | EAC materially exceeds ceiling (>10% over) | Red breach indicator, Review Note required |

**`reviewNoteStatus` values:**

| Value | Meaning |
|---|---|
| `NONE` | No Review Note required |
| `IN_PREPARATION` | Team preparing submission — not yet with approving authority |
| `SUBMITTED` | Formally submitted — awaiting approval decision |
| `APPROVED` | Review Note approved — new ceiling established |

**Portfolio summary from generated data:**
- 17 projects COMFORTABLE (>15% headroom)
- 36 projects on WATCH (5–15% headroom)
- 7 projects WARNING (<5% headroom)
- 20 projects BREACHED
- 20 projects BREACHED_MATERIAL
- 14 Review Notes IN_PREPARATION
- 17 Review Notes SUBMITTED (awaiting decision)
- 12 Review Notes APPROVED (ceiling already uplifted)

**Critical insight for the galaxy:** `headroomM` and `breachStatus` are independent of RAG status. A project can be GREEN (CPI ≥ 0.95) but BREACHED on business case — meaning it is performing efficiently against a budget that has already exceeded its approval. This is a governance risk invisible to EVM alone. The galaxy must surface this as a distinct visual signal.

---

## 9. Key Design Constraints

1. **No tables as primary views.** Data tables are only accessible as a secondary export/detail mode, never the main screen.
2. **No static snapshots.** Every visualisation must respond to the temporal slider.
3. **Dark space aesthetic throughout.** Background: `#05080f`. Accent palette: green `#00ff88`, amber `#ffaa00`, red `#ff3355`, blue `#0088ff`, purple for SO nodes `#aa44ff`.
4. **Performance.** With 100 project nodes + supplier nodes + risk nodes (~300+ total), Three.js must use instanced meshes and LOD (Level of Detail) — full geometry only when zoomed in.
5. **Accessibility.** All critical information must also be readable in the side panel, not only conveyed by colour in the 3D scene.
6. **Offline-first.** All data is local JSON. No external API calls except the optional Anthropic AI narrative endpoint.
7. **UK defence terminology throughout.** RAG, CPI, SPI, CADMID, KDP, BAC, EAC, VAC, TRL, IPA, SRO — use these consistently.

---

## 10. Build Sequence for Claude Code

Claude Code should build in this sequence, validating each step before proceeding:

1. `npm create vite@latest . -- --template react-ts` then install all dependencies
2. Build `types.ts` — complete TypeScript interfaces for all 14 JSON files + 5 new files
3. Build `assembler.ts` — load all JSON, construct unified graph model
4. Build `ensemble.ts` engine with unit tests against known `temporal-snapshots.json` values
5. Build `GalaxyScene.tsx` with placeholder sphere nodes (no data yet) + camera controls
6. Wire real node data: sizes, colours, positions from `spatial-coords.json`
7. Add `EdgeLines.tsx` using `dependencies.json`
8. Add `ProgrammeHalo.tsx` grouping clouds
9. Build `TimelineSlider.tsx` + `useTimeTravel.ts` — wire to scene colours
10. Build `NodeDetailPanel.tsx` with `EnsembleFanChart.tsx`
11. Build `FilterHUD.tsx`
12. Build `AIQueryPanel.tsx` + `narrativeEngine.ts`
13. Build `MiniMap.tsx`
14. Generate the remaining enrichment JSON files (see Section 8) — NOTE: `business-cases.json` is already generated and in `/data/`; generate the other 5
15. Full integration pass: all data flows end-to-end
16. Visual polish: node pulse animations, camera transition easing, ensemble fog effect
17. Performance audit: ensure smooth 60fps with all nodes visible

---

## 11. Claude Code Working Conventions

- Commit logical units: one file or one feature per commit message
- All TypeScript — no `any` types except where unavoidable with Three.js raw geometry
- All components under 200 lines; extract sub-components freely
- Ensemble engine must be pure functions (no side effects) to enable easy testing
- Console-log the ensemble computation for the first 3 projects on startup for debugging
- If a JSON file has a parsing error, log a warning and continue — never crash the app on bad data
- The `PLAN.md` tracks task status — update it as tasks complete
