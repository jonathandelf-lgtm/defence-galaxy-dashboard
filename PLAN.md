# PLAN.md — Defence Portfolio Galaxy Dashboard
## Build Plan & Task Tracker

> **Status Key:** ⬜ Not Started | 🔄 In Progress | ✅ Complete | ❌ Blocked
> **Last Updated:** 2026-02-17
> **Claude Code Entry Point:** Open terminal in `C:\Users\jonat\Documents\defence-pm-dashboard` and run `claude`

---

## Quick Reference — What We're Building

A **3D WebGL galaxy-map visualisation** of the UK Defence Acquisition portfolio. Think EVE Online's star map, but every "star" is a live project node whose colour, size, and pulse encode its health. The user can drag a time slider to travel from 24 months in the past through the present and 12 months into an ensemble-forecast future, watching the portfolio universe evolve in real time.

**Key design pillars (from the CLAUDE.md specification):**
- Dark space aesthetic — no tables, no rows, no columns as primary views
- Zoom from portfolio → programme → project → milestone, like zooming galaxy → solar system
- Temporal slider: past (actual data) ↔ present ↔ future (ensemble P50/P80/P90 fan)
- AI "Why?" button on every node — calls Anthropic API with full project context
- EVE Online / Elite Dangerous visual DNA: glowing nodes, connection lines, programme halos

---

## Phase 0 — Environment Setup ✅ COMPLETE

| # | Task | Owner | Status | Notes |
|---|---|---|---|---|
| 0.1 | Verify Node.js ≥ 20 installed (`node --version`) | Dev | ✅ | Node v24.11.1 |
| 0.2 | Verify Claude Code CLI installed (`claude --version`) | Dev | ✅ | Running |
| 0.3 | Set `ANTHROPIC_API_KEY` environment variable | Dev | ⬜ | Needed for AI narrative panel |
| 0.4 | Create project directory structure | Claude Code | ✅ | Vite + React-TS scaffold created manually |
| 0.5 | Install all npm dependencies | Claude Code | ✅ | three, r3f, drei, recharts, zustand, framer-motion, tailwindcss installed |
| 0.6 | Copy all 14 JSON data files into `/data/` | Dev | ✅ | Files in data/loaders/ |
| 0.7 | Verify all JSON files parse cleanly | Claude Code | ✅ | Dev server starts OK on localhost:5173 |

**npm install command:**
```bash
npm create vite@latest . -- --template react-ts
npm install three @react-three/fiber @react-three/drei d3 recharts zustand framer-motion
npm install tailwindcss @types/three @types/d3
npm install -D vitest @testing-library/react
```

---

## Phase 1 — Data Layer & Type System ✅ COMPLETE

*Goal: Every JSON file is typed and assembled into a unified graph model. No UI yet.*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 1.1 | Define all TypeScript interfaces | `src/data/types.ts` | ✅ | All 15 JSON schemas typed; zero any except Three.js |
| 1.2 | Write JSON loaders with validation | `src/data/loaders.ts` | ✅ | All 15 files loaded as typed exports |
| 1.3 | Build graph assembler | `src/data/assembler.ts` | ✅ | GalaxyGraph with 100 nodes, metadata, startup console log |
| 1.4 | Add cross-reference enrichment | `assembler.ts` | ✅ | Projects decorated with supplier, risks, HR, milestones, financials, BC |
| 1.5 | Startup console validation | `assembler.ts` | ✅ | "Galaxy loaded: 100 projects" + breach/review counts logged |

**GalaxyGraph Model (target output of assembler):**
```typescript
interface GalaxyGraph {
  nodes: GalaxyNode[];       // Projects + Programmes + SOs + Suppliers + Risks + Milestones
  edges: GalaxyEdge[];       // All relationship types
  temporalIndex: TemporalMap; // Keyed by month string "YYYY-MM"
  ensembleData: EnsembleMap;  // Keyed by projectId
  metadata: GraphMeta;
}
```

---

## Phase 2 — Ensemble Forecast Engine ✅ COMPLETE

*Goal: Pure TypeScript engine computes P50/P80/P90 fan for every project and the portfolio.*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 2.1 | Pattern archetype trajectory library | `src/engine/archetypes.ts` | ✅ | 9 archetypes with CPI trajectories + variance profiles |
| 2.2 | Pattern-blend forecast (Forecast A) | `src/engine/patternMatcher.ts` | ✅ | Normalised weighted blend of 9 archetype trajectories |
| 2.3 | Monte Carlo EAC projection (Forecast B) | `src/engine/monteCarlo.ts` | ✅ | Log-normal fit from P50/P80/P90 snapshot values |
| 2.4 | Trend extrapolation + bootstrap (Forecast C) | `src/engine/trendExtrapolator.ts` | ✅ | R²-weighted band width; bootstrap resampling |
| 2.5 | Ensemble combiner | `src/engine/ensemble.ts` | ✅ | Configurable A/B/C weights; σ_divergence grows with horizon |
| 2.6 | RAG probability converter | `src/engine/ensemble.ts` | ✅ | `probabilityOfRed()` — 0-1 score driving node warning glow |
| 2.7 | Portfolio-level aggregation | `src/engine/ensemble.ts` | ✅ | `portfolioForecast()` — G/A/R counts + EAC fan |
| 2.8 | Browser validation | `ensemble.ts` | ✅ | PRJ-T01 P(RED)+6 logged to console on startup |

**Critical Test Case — "Currently GREEN, Forecast RED in 6 months":**
Use `temporal-snapshots.json` to find 3+ projects where RAG improved then declined. Verify the ensemble correctly identifies the forward risk using pattern archetype + trend data.

---

## Phase 3 — 3D Scene Foundation

*Goal: A navigable dark-space scene with positioned, coloured, sized placeholder nodes.*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 3.1 | Three.js canvas setup + dark background | `src/scene/GalaxyScene.tsx` | ⬜ | `#05080f` background, ambient + point lights |
| 3.2 | Camera controller (orbit, zoom, pan) | `src/scene/CameraController.tsx` | ⬜ | Smooth scroll-zoom, click-drag orbit, double-click zoom-to |
| 3.3 | Generate `spatial-coords.json` | `data/spatial-coords.json` | ⬜ | D3 force-directed 3D layout; programme clusters visible |
| 3.4 | Instanced node meshes | `src/scene/NodeMesh.tsx` | ⬜ | All 100 projects + programmes + SOs rendered, 60fps |
| 3.5 | Node colour by RAG | `NodeMesh.tsx` | ⬜ | Green `#00ff88` / Amber `#ffaa00` / Red `#ff3355` |
| 3.6 | Node size by budget (log scale) | `NodeMesh.tsx` | ⬜ | Smallest project ≥ 8px, largest ≤ 40px apparent radius |
| 3.7 | Node pulse animation | `NodeMesh.tsx` | ⬜ | RED nodes pulse fast (1Hz), AMBER slow (0.3Hz), GREEN breathe (0.1Hz) |
| 3.8 | Level-of-detail zoom detection | `GalaxyScene.tsx` | ⬜ | Level 1/2/3 based on camera distance; label visibility gated |
| 3.9 | Node hover tooltip | `GalaxyScene.tsx` | ⬜ | Shows project name, RAG, budget on hover |
| 3.10 | Node click event → Zustand state | `GalaxyScene.tsx` | ⬜ | Sets `selectedNodeId` in global store |

---

## Phase 4 — Connections & Programme Halos

*Goal: The galaxy has visible structure — clusters, connections, "constellations".*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 4.1 | Generate `dependencies.json` (80-120 edges) | `data/dependencies.json` | ⬜ | Major inter-programme links; realistic UK defence dependencies |
| 4.2 | Render dependency edges | `src/scene/EdgeLines.tsx` | ⬜ | Animated flow dots on supplier dependency lines |
| 4.3 | Programme halo clouds | `src/scene/ProgrammeHalo.tsx` | ⬜ | Translucent spherical fog grouping member projects |
| 4.4 | Strategic Objective nebula regions | `GalaxyScene.tsx` | ⬜ | Large volumetric particle cloud, colour = SO RAG |
| 4.5 | Risk contagion lines | `EdgeLines.tsx` | ⬜ | Orange dashed lines; opacity = risk probability |
| 4.6 | Critical path chain | `EdgeLines.tsx` | ⬜ | Bright white thick lines between critical milestones |
| 4.7 | Edge filter toggles wired to FilterHUD | `EdgeLines.tsx` | ⬜ | Show/hide each edge type independently |

---

## Phase 5 — Temporal Time-Travel

*Goal: The user can drag the slider and watch the universe evolve.*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 5.1 | Temporal state in Zustand | `src/hooks/useTimeTravel.ts` | ⬜ | `currentMonth: string`, `mode: 'past' \| 'present' \| 'future'`, `percentile: 50 \| 80 \| 90` |
| 5.2 | Timeline slider UI | `src/panels/TimelineSlider.tsx` | ⬜ | 36-month range (24 past + 12 future); play button |
| 5.3 | Past mode: colour from temporal-snapshots | `GalaxyScene.tsx` | ⬜ | Dragging left updates all node colours from historical data |
| 5.4 | Future mode: ensemble colours + halos | `GalaxyScene.tsx` | ⬜ | Dragging right shows P50/P80/P90 RAG colours |
| 5.5 | Uncertainty fog effect | `src/scene/TemporalParticles.tsx` | ⬜ | Nodes blur slightly; halos widen as slider moves forward |
| 5.6 | "Dawn of trouble" warning glow | `NodeMesh.tsx` | ⬜ | Projects currently GREEN but P80-forecast AMBER/RED get orange creep animation |
| 5.7 | Play/pause auto-advance | `TimelineSlider.tsx` | ⬜ | 1 second per month; smooth interpolation |
| 5.8 | Date indicator overlay | `GalaxyScene.tsx` | ⬜ | Top-centre: "March 2025 — ACTUAL" / "September 2025 — P80 FORECAST" |

---

## Phase 6 — Node Detail Panel & Ensemble Charts

*Goal: Clicking a node opens a rich, AI-grade information panel.*

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 6.1 | Panel slide-in animation | `src/panels/NodeDetailPanel.tsx` | ⬜ | Framer Motion slide from right; dark glass aesthetic |
| 6.2 | Project header section | `NodeDetailPanel.tsx` | ⬜ | Name, programme, SO, CADMID phase, contract type, SRO |
| 6.3 | Ensemble fan chart — CPI | `src/panels/EnsembleFanChart.tsx` | ⬜ | 12-month forward; P50 line + P80/P90 shaded bands |
| 6.4 | Ensemble fan chart — SPI | `EnsembleFanChart.tsx` | ⬜ | Same design, different metric |
| 6.5 | Ensemble fan chart — Cost (EAC) | `EnsembleFanChart.tsx` | ⬜ | £M values; budget line as reference |
| 6.6 | RAG probability heatmap | `NodeDetailPanel.tsx` | ⬜ | 12-month grid: each cell colour-coded by P(RED) |
| 6.7 | Risk summary | `NodeDetailPanel.tsx` | ⬜ | Top 3 risks: title, pre-score, trend |
| 6.8 | Milestone timeline | `NodeDetailPanel.tsx` | ⬜ | Next 4 milestones; baseline vs. forecast; slip days |
| 6.9 | Reconciler credibility flag | `NodeDetailPanel.tsx` | ⬜ | Show "REPORTED: GREEN / CALCULATED: RED" if mismatch |
| 6.10 | Supplier health strip | `NodeDetailPanel.tsx` | ⬜ | Supplier name, RAG, financial health score, delivery on-time % |
| 6.11 | Benefits realisation indicator | `NodeDetailPanel.tsx` | ⬜ | Planned vs. forecast benefit value; lead indicator progress |

---

## Phase 7 — Filter HUD & Search

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 7.1 | Filter panel overlay | `src/panels/FilterHUD.tsx` | ⬜ | Top-left; collapsible; dark glass |
| 7.2 | Node type toggles | `FilterHUD.tsx` | ⬜ | Projects / Programmes / SOs / Suppliers / Risks / Milestones |
| 7.3 | RAG filter buttons | `FilterHUD.tsx` | ⬜ | Show all / AMBER+ / RED only |
| 7.4 | Strategic Objective filter | `FilterHUD.tsx` | ⬜ | Dropdown multi-select |
| 7.5 | CADMID Phase filter | `FilterHUD.tsx` | ⬜ | Concept / Assessment / Demonstration / Manufacture / In-Service |
| 7.6 | Ensemble weight sliders | `FilterHUD.tsx` | ⬜ | A/B/C sliders (sum to 1.0); recomputes ensemble on change |
| 7.7 | Colour mode switcher | `FilterHUD.tsx` | ⬜ | RAG / TRL / Budget / Capability Thread |
| 7.8 | Search bar (top right) | `GalaxyScene.tsx` | ⬜ | Type project name → camera flies to node |
| 7.9 | Mini-map (bottom right) | `src/panels/MiniMap.tsx` | ⬜ | 2D SVG overview of full galaxy; shows camera viewport |

---

## Phase 8 — AI Narrative Engine ✅ COMPLETE

| # | Task | File(s) | Status | Acceptance Criteria |
|---|---|---|---|---|
| 8.1 | Context assembler | `src/ai/narrativeEngine.ts` | ✅ | Collects all 14 JSON data points for target project |
| 8.2 | Anthropic API call | `narrativeEngine.ts` | ✅ | `claude-sonnet-4-5-20250929`; structured system prompt; streaming |
| 8.3 | "Why is this at risk?" response parser | `narrativeEngine.ts` | ✅ | Streams response; renders as 4-section formatted text |
| 8.4 | AI panel UI | `src/panels/AIQueryPanel.tsx` | ✅ | Chat-style; user can type follow-up questions; multi-turn |
| 8.5 | Pre-built question buttons | `AIQueryPanel.tsx` | ✅ | 5 one-click questions: Why at risk / Supplier / What changed / BC position / Can it recover |
| 8.6 | Lessons-learned surfacing | `AIQueryPanel.tsx` | ✅ | Tab shows 5 applicable cross-programme lessons with expandable detail |
| 8.7 | API error handling | `narrativeEngine.ts` | ✅ | Rich data-summary fallback if VITE_ANTHROPIC_API_KEY not set |
| 8.8 | Follow-up multi-turn chat | `narrativeEngine.ts` + `AIQueryPanel.tsx` | ✅ | `streamFollowUp()` maintains conversation history |
| 8.9 | "Why?" button in NodeDetailPanel | `NodeDetailPanel.tsx` | ✅ | Button toggles AI panel open/closed; glows blue when active |
| 8.10 | AI panel state in Zustand | `useGalaxyState.ts` | ✅ | `aiPanelOpen` + `setAiPanelOpen` actions; auto-closes on deselect |
| 8.11 | Vite env type support | `src/vite-env.d.ts` | ✅ | `import.meta.env.VITE_ANTHROPIC_API_KEY` typed correctly |

**Setup:** Add `VITE_ANTHROPIC_API_KEY=sk-ant-...` to `.env.local` in project root to enable live AI analysis. Without it, a rich data-summary narrative is shown instead.

---

## Phase 9 — Enrichment Data Generation

*Goal: Generate the 5 new synthetic-but-realistic JSON data files.*

| # | Task | File | Status | Target Size |
|---|---|---|---|---|
| 9.1 | `spatial-coords.json` | D3 force-directed 3D coords for all nodes | ⬜ | ~300 nodes |
| 9.2 | `dependencies.json` | Inter-project and project-supplier dependency edges | ⬜ | 80–120 edges |
| 9.3 | `change-requests.json` | Formal change proposals across all projects | ⬜ | 150–200 CRs |
| 9.4 | `lessons-learned.json` | Cross-programme assurance lessons | ⬜ | 60–80 lessons |
| 9.5 | `capability-threads.json` | Military capability thread mappings | ⬜ | 12–15 threads |
| 9.6 | `business-cases.json` | Business case approvals, cost ceilings, Review Note status | ✅ | 100 records — **ALREADY GENERATED** |

Each file should be generated by Claude Code using the existing data as context to ensure consistency (right project IDs, realistic cost/schedule impact figures, plausible capability thread membership).

---

## Phase 10 — Integration & Polish

| # | Task | Status | Notes |
|---|---|---|---|
| 10.1 | End-to-end data flow test | ⬜ | All 100 projects visible, coloured, interactive |
| 10.2 | Temporal slider full range test | ⬜ | Past RAG from snapshots; future from ensemble |
| 10.3 | AI panel test (3 projects) | ⬜ | Verify Anthropic API responses are grounded in data |
| 10.4 | Performance audit | ⬜ | Target: 60fps with all nodes + edges visible (instanced rendering) |
| 10.5 | LOD transitions | ⬜ | Smooth zoom between Level 1/2/3 without pop |
| 10.6 | Dark glass UI polish | ⬜ | Consistent `backdrop-blur`, border glow, panel shadows |
| 10.7 | Node pulse + ensemble halo animations | ⬜ | No jank; use `requestAnimationFrame` properly |
| 10.8 | Keyboard shortcuts | ⬜ | ESC=back, F=search, Space=play/pause, 1/2/3=percentile |
| 10.9 | README.md | ⬜ | How to run, data file descriptions, keyboard shortcuts |

---

## Data Gap Analysis — What's Missing from Current JSON Files

Based on review of all 14 existing files against the galaxy visualisation requirements, here is a priority-ordered list of data gaps and the impact on the application:

### HIGH PRIORITY GAPS (blocking features)

| Gap | Impact | Solution |
|---|---|---|
| No spatial coordinates | Cannot position nodes in 3D space | Generate `spatial-coords.json` (Phase 9.1) |
| No project-to-project dependency edges | Cannot draw inter-programme connection lines; cannot compute risk contagion | Generate `dependencies.json` (Phase 9.2) |
| No formal change history | AI cannot explain *why* cost/schedule has moved from baseline | Generate `change-requests.json` (Phase 9.3) |
| ~~No business case approval data~~ | ~~Cannot show headroom to ceiling or Review Note status~~ | ✅ **RESOLVED** — `business-cases.json` generated (100 records) |

### MEDIUM PRIORITY GAPS (enriching features)

| Gap | Impact | Solution |
|---|---|---|
| Risk register has no `affectedProjectIds` field | Cannot draw risk contagion edges to *other* projects | Add `crossProjectRisk: boolean` + `contagionTargetIds[]` to each risk |
| Milestones have no predecessor/successor links | Cannot draw critical path chain | Add `predecessorId` and `successorId` to milestone records |
| Suppliers have no geographic location | Cannot show supply chain geography overlay | Add `country`, `city`, `lat`, `lng` to supplier records (already have `country` string but not lat/lng) |
| HR persons have no skill/specialism field | Cannot show "scarce specialist" resource risk nodes | Add `specialisms: string[]` to HR records |
| Benefits have no milestone dependency | Cannot show "benefit at risk if milestone slips" edge | Add `linkedMilestoneIds[]` to benefit records |

### LOWER PRIORITY GAPS (nice-to-have)

| Gap | Impact | Solution |
|---|---|---|
| No cross-programme lessons learned | AI cannot reference analogous past failures | Generate `lessons-learned.json` (Phase 9.4) |
| No capability thread mapping | Cannot offer "capability view" colour mode | Generate `capability-threads.json` (Phase 9.5) |
| No IPA review scheduling forward dates | Cannot show "assurance review due" nodes in future time | Add `nextReviewDate` and `nextReviewType` to projects |
| No monthly RAG history in projects.json | Temporal slider relies entirely on temporal-snapshots; any project not in snapshots has no history | Verify all 100 projects are represented in temporal-snapshots |

---

## Ensemble Forecast — Worked Example

To illustrate what the ensemble should produce, here is the expected computation for `PRJ-T01` (TEMPEST-SIS):

**Input data:**
- `currentCpi`: 0.91, `currentSpi`: 0.88
- `pattern`: CHRONIC_AMBER, `bestSimilarity`: 0.84 (implied)
- `cpiLinSlope`: 0.0, `cpiLinR2`: 0.46
- `monteCarlo.cpi`: P50=0.86, P80=0.84, P90=0.83

**Forecast A (Pattern Blend):**
CHRONIC_AMBER archetype: flat ~0.88 CPI, low variance ±0.02
→ Month +6: P50=0.89, P80=0.87, P90=0.86

**Forecast B (Monte Carlo):**
Log-normal fit to P50=0.86, P80=0.84, P90=0.83
→ Month +6: P50=0.86, P80=0.84, P90=0.83

**Forecast C (Trend Extrapolation):**
Slope ~0.0, R²=0.46 (moderate), bootstrap from monthly actuals
→ Month +6: P50=0.91, P80=0.89, P90=0.87 (wide bootstrap bands)

**Ensemble (weights 0.40/0.35/0.25):**
- P50 = 0.40×0.89 + 0.35×0.86 + 0.25×0.91 = **0.884**
- P80 = 0.40×0.87 + 0.35×0.84 + 0.25×0.89 = **0.864**
- P90 = 0.40×0.86 + 0.35×0.83 + 0.25×0.87 = **0.851**

**RAG probability at month +6:** P(AMBER) ≈ 0.95, P(RED) ≈ 0.12
→ Node shows AMBER at P50, AMBER at P80, AMBER at P90
→ No warning glow (already AMBER today)

Now contrast with a project like `PRJ-078` (TRAI5 — currently RED with GRADUAL_DECLINE pattern):
→ P50 goes RED within 2 months, P90 goes RED immediately
→ Strong warning glow even at P50; visible risk to user in future time-travel mode

---

## Visual Reference Notes (from Web Research)

The following game-derived design patterns directly inform our implementation:

**From EVE Online Star Map (EVE University Wiki):**
- *"3D view of the whole galaxy — every single dot is a system in itself"* — our every node is a project
- *"Flatten Map option"* — we offer a 2D "top-down" view alternative for users who prefer it
- *"Zoom seamlessly from galaxy all the way down to solar system level"* — our Level 1/2/3 zoom
- *"Grouping options: show at region or constellation level"* — our SO / Programme grouping

**From Elite Dangerous ED3D Galaxy Map (GitHub — gbiobob):**
- *"JSON file to fill the map. Manage click event to display information related to a system"* — our `spatial-coords.json` + click → NodeDetailPanel
- *"HUD with customisable categories to filter the map"* — our FilterHUD
- *"Systems coloured using color attribute that can be set on each category"* — our RAG/TRL/budget colour modes
- *"Show exploration routes"* — our critical path chain overlay
- Technology: **Three.js + WebGL** — directly adopted

**From Elite Dangerous Galaxy Map (Fandom Wiki):**
- *"View tab: colour code each system based upon allegiance, population, economy type"* — our Filter HUD colour mode switcher
- *"Trade routes displayed in Map mode, colour-coded by commodity"* — our dependency edge types

---

## Success Criteria for MVP

The MVP is complete when a user can:

1. ✅ Open the app and see ~100+ glowing nodes in a dark 3D space, clustered by programme/SO
2. ✅ Zoom in from portfolio → programme cluster → individual project node
3. ✅ Drag the time slider backwards to see the portfolio as it was 12 months ago (colours update)
4. ✅ Drag the time slider forwards 6 months and see which currently-GREEN projects are forecast to go AMBER or RED
5. ✅ Click any project node and see its ensemble fan chart with P50/P80/P90 bands
6. ✅ Click "Why is this project at risk?" and receive a grounded AI explanation citing specific data
7. ✅ Filter to show only RED projects in the "Space / ISR" Strategic Objective

---

*End of PLAN.md — Update task status (⬜→🔄→✅) as Claude Code completes each item.*
