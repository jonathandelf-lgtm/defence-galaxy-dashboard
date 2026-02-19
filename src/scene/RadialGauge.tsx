// ============================================================
// RADIAL GAUGE — Three concentric rings around each node
//
// DESIGN:
//   Ring 0 (innermost) : CPI  — cost performance index
//   Ring 1 (middle)    : SPI  — schedule performance index
//   Ring 2 (outermost) : Risk — aggregated risk score
//
//   Each ring: 10 segments spanning 270°.
//   Each segment is either filled (RAG colour) or empty (dark track).
//   A solid dark backing arc sits behind each ring so empty segments
//   read as intentional gaps, not missing pixels.
//   Ring separation: outer rings have clearly larger radii so there
//   is visible empty space between them.
//
// FILL LOGIC (per spec — SPI=0.94 → GREEN, 4/10 filled):
//   GREEN band : value ∈ [0.90, 1.00]  fill = ceil((v-0.90)/0.10 × 10)
//   AMBER band : value ∈ [0.80, 0.90)  fill = ceil((v-0.80)/0.10 × 10)
//   RED   band : value < 0.80          fill = ceil((v/0.80) × 10)
//   All 10 segments use the same band colour; filled ones are bright.
//
// FUTURE MODE:
//   CPI/SPI are replaced by the ensemble p50/p80/p90 forecast at
//   the selected future month.  Risk stays static (no forecast model).
//   Nodes show forecast data — no dimming in future mode.
//
// PAST MODE:
//   CPI/SPI are adjusted by the nearest temporal snapshot.
//
// SIZING:
//   Camera projection maps world-radius → screen px each frame.
//   Rings hide when projected radius < ZOOM_HIDE_PX.
// ============================================================

import { useRef, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { budgetToRadius } from './NodeMesh'
import { ensembleForecast } from '../engine/ensemble'
import { useGalaxyState } from '../hooks/useGalaxyState'
import type { GaugeArc } from '../hooks/useGalaxyState'

// ── Tuning ────────────────────────────────────────────────────
// Ring radii as multiples of node radius (clearly spaced so rings
// don't visually merge even on small nodes).
const RING_FACTORS   = [1.40, 1.90, 2.45]  // inner / mid / outer
const TICKS_PER_RING = 10
const TICK_GAP_DEG   = 5.0    // gap between ticks — larger = crisper
const STROKE_W       = 3.5    // fixed SVG stroke width in px (not fraction)
const TRACK_W        = 1.5    // backing track stroke width in px
const BASE_OPACITY   = 0.92
const HOVER_OPACITY  = 1.00
const ZOOM_HIDE_PX   = 6      // hide when projected node radius < 6px
const SVG_PX         = 128    // internal SVG canvas size

const RING_START  = 135       // bottom-left, clockwise
const TOTAL_SWEEP = 270

// ── Colours ───────────────────────────────────────────────────
const RAG_COL: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffcc00',
  RED:   '#ff3366',
}
// Dark backing track — visible against space background
const TRACK_COL  = '#1a2030'
const TRACK_EDGE = '#2a3448'   // slightly lighter ring separator

// ── CPI / SPI band logic ──────────────────────────────────────
// Thresholds calibrated: SPI 0.94 → GREEN, 4/10 filled
//   GREEN [0.90, 1.00] : fill = ceil((v−0.90)/0.10 × 10)
//   AMBER [0.80, 0.90) : fill = ceil((v−0.80)/0.10 × 10)
//   RED   [0,    0.80) : fill = ceil((v/0.80)    × 10)
const CPI_GREEN = 0.90
const CPI_AMBER = 0.80
const CPI_BAND  = 0.10

function cpiRagFill(value: number): { rag: string; filled: number } {
  const v = Math.max(0, Math.min(1.20, value))
  if (v >= CPI_GREEN) {
    const pos = Math.min(1, (v - CPI_GREEN) / CPI_BAND)
    return { rag: 'GREEN', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
  }
  if (v >= CPI_AMBER) {
    const pos = (v - CPI_AMBER) / CPI_BAND
    return { rag: 'AMBER', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
  }
  const pos = v / CPI_AMBER
  return { rag: 'RED', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
}

// ── Risk band logic ───────────────────────────────────────────
const RISK_GREEN = 0.80
const RISK_AMBER = 0.50

function riskRagFill(score: number): { rag: string; filled: number } {
  const v = Math.max(0, Math.min(1, score))
  if (v >= RISK_GREEN) {
    const pos = (v - RISK_GREEN) / (1.0 - RISK_GREEN)
    return { rag: 'GREEN', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
  }
  if (v >= RISK_AMBER) {
    const pos = (v - RISK_AMBER) / (RISK_GREEN - RISK_AMBER)
    return { rag: 'AMBER', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
  }
  const pos = v / RISK_AMBER
  return { rag: 'RED', filled: Math.max(1, Math.ceil(pos * TICKS_PER_RING)) }
}

function riskScore(node: (typeof galaxyGraph.nodes)[0]): number {
  const total = node.risks.length
  if (total === 0) return 1
  const bad = node.risks.filter(r =>
    r.ragRating === 'High' || r.ragRating === 'Critical').length
  return 1 - bad / total
}

// ── Arc path helpers ──────────────────────────────────────────
function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const toRad = (d: number) => (d * Math.PI) / 180
  const sx = cx + r * Math.cos(toRad(startDeg))
  const sy = cy + r * Math.sin(toRad(startDeg))
  const ex = cx + r * Math.cos(toRad(endDeg))
  const ey = cy + r * Math.sin(toRad(endDeg))
  const span = endDeg - startDeg
  return `M ${sx} ${sy} A ${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${ex} ${ey}`
}

// Full backing arc for one ring (entire 270° sweep)
function fullArcPath(cx: number, cy: number, r: number): string {
  return arcPath(cx, cy, r, RING_START, RING_START + TOTAL_SWEEP)
}

// Single tick arc
function tickPath(cx: number, cy: number, r: number, tickIdx: number): string {
  const tickSpan  = TOTAL_SWEEP / TICKS_PER_RING
  const drawn     = tickSpan - TICK_GAP_DEG
  const startDeg  = RING_START + tickIdx * tickSpan
  const endDeg    = startDeg + Math.max(1, drawn)
  return arcPath(cx, cy, r, startDeg, endDeg)
}

// ── SVG ring component ────────────────────────────────────────
interface RingProps {
  cx: number; cy: number; r: number
  filled: number; rag: string; enabled: boolean
}

function Ring({ cx, cy, r, filled, rag, enabled }: RingProps) {
  // When disabled, render nothing — backing arc would show as faint dark rings
  if (!enabled) return null
  const col = RAG_COL[rag] ?? RAG_COL.AMBER
  return (
    <g>
      {/* Dark backing arc — full 270°, makes gaps solid and readable */}
      <path
        d={fullArcPath(cx, cy, r)}
        fill="none"
        stroke={TRACK_COL}
        strokeWidth={STROKE_W + 1}
        strokeLinecap="butt"
      />
      {/* Tick segments */}
      {Array.from({ length: TICKS_PER_RING }, (_, ti) => (
        <path
          key={ti}
          d={tickPath(cx, cy, r, ti)}
          fill="none"
          stroke={ti < filled ? col : TRACK_EDGE}
          strokeWidth={STROKE_W}
          strokeLinecap="butt"
        />
      ))}
    </g>
  )
}

// ── Three-ring SVG gauge ──────────────────────────────────────
interface GaugeSVGProps {
  cpi: number; spi: number; riskVal: number
  showCpi: boolean; showSpi: boolean; showRisk: boolean
}

function GaugeSVG({ cpi, spi, riskVal, showCpi, showSpi, showRisk }: GaugeSVGProps) {
  const cx = SVG_PX / 2
  const cy = SVG_PX / 2

  // SVG ring radii.  These are proportions of the SVG canvas.
  // The outer ring ratio (0.44) must match the scaling formula in useFrame.
  // We keep clear space between rings: 0.27 / 0.355 / 0.44 → gaps of ~10px.
  const rInner = SVG_PX * 0.270
  const rMid   = SVG_PX * 0.355
  const rOuter = SVG_PX * 0.440

  const { rag: cpiRag,  filled: cpiFilled  } = cpiRagFill(cpi)
  const { rag: spiRag,  filled: spiFilled  } = cpiRagFill(spi)
  const { rag: riskRag, filled: riskFilled } = riskRagFill(riskVal)

  return (
    <svg
      width={SVG_PX} height={SVG_PX}
      viewBox={`0 0 ${SVG_PX} ${SVG_PX}`}
      style={{ overflow: 'visible', pointerEvents: 'none', display: 'block' }}
    >
      {/* CPI — inner ring */}
      <Ring cx={cx} cy={cy} r={rInner}
            filled={cpiFilled}  rag={cpiRag}  enabled={showCpi} />
      {/* SPI — middle ring */}
      <Ring cx={cx} cy={cy} r={rMid}
            filled={spiFilled}  rag={spiRag}  enabled={showSpi} />
      {/* Risk — outer ring */}
      <Ring cx={cx} cy={cy} r={rOuter}
            filled={riskFilled} rag={riskRag} enabled={showRisk} />
    </svg>
  )
}

// ── Shared filter logic (exported for NodeMesh, EdgeLines) ────
export function nodePassesFilters(
  node: (typeof galaxyGraph.nodes)[0],
  filters: {
    ragFilter: string; breachFilter: string; reviewNoteActive: boolean
    soFilter: string[]; phaseFilter: string[]
    programmeFilter: string[]; hrLevelFilter: string[]
  }
): boolean {
  const { ragFilter, breachFilter, reviewNoteActive,
          soFilter, phaseFilter, programmeFilter, hrLevelFilter } = filters
  const rag = node.project.ragOverall
  const bc  = node.businessCase
  if (ragFilter === 'red_only'   && rag !== 'RED')   return false
  if (ragFilter === 'amber_plus' && rag === 'GREEN')  return false
  if (breachFilter === 'warning_plus' && bc) {
    if (bc.breachStatus === 'COMFORTABLE' || bc.breachStatus === 'WATCH') return false
  }
  if (reviewNoteActive && bc) {
    if (bc.reviewNoteStatus !== 'IN_PREPARATION' && bc.reviewNoteStatus !== 'SUBMITTED') return false
  }
  if (soFilter.length        > 0 && !soFilter.includes(node.project.strategicObjectiveId)) return false
  if (phaseFilter.length     > 0 && !phaseFilter.includes(node.project.cadmidPhase))       return false
  if (programmeFilter.length > 0 && !programmeFilter.includes(node.project.programmeId))   return false
  if (hrLevelFilter.length   > 0 &&
      !node.hrPersons.some(p => hrLevelFilter.includes(p.level))) return false
  return true
}

// ── Per-node gauge component ──────────────────────────────────
interface NodeGaugeProps {
  node:        (typeof galaxyGraph.nodes)[0]
  pos:         { x: number; y: number; z: number }
  worldRadius: number
  showCpi: boolean; showSpi: boolean; showRisk: boolean
  cpi: number; spi: number
  // No dimmed prop — future mode shows forecast data, not greyed rings
}

function NodeGauge({ node, pos, worldRadius, showCpi, showSpi, showRisk, cpi, spi }: NodeGaugeProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const { camera, size } = useThree()

  // Per-instance scratch vectors stored in refs — avoids the module-level
  // shared-vector race condition where 100 useFrame callbacks all write to
  // the same THREE.Vector3 objects in the same JS microtask tick, corrupting
  // each other's intermediate projection results (visible as overlapping /
  // wildly-scaled gauge rings on specific nodes).
  const _worldPos = useRef(new THREE.Vector3()).current
  const _camRight = useRef(new THREE.Vector3()).current
  const _edgePos  = useRef(new THREE.Vector3()).current

  const nodeWorldPos = useMemo(
    () => new THREE.Vector3(pos.x, pos.y, pos.z),
    [pos.x, pos.y, pos.z]
  )

  const rVal = riskScore(node)

  useFrame(() => {
    const el = wrapRef.current
    if (!el) return

    _worldPos.copy(nodeWorldPos).project(camera)
    const cx = (_worldPos.x *  0.5 + 0.5) * size.width
    const cy = (_worldPos.y * -0.5 + 0.5) * size.height

    camera.getWorldDirection(_edgePos)
    _camRight.crossVectors(_edgePos, camera.up).normalize()
    _edgePos.copy(nodeWorldPos).addScaledVector(_camRight, worldRadius).project(camera)
    const ex = (_edgePos.x *  0.5 + 0.5) * size.width
    const ey = (_edgePos.y * -0.5 + 0.5) * size.height

    const projectedRadius = Math.sqrt((ex - cx) ** 2 + (ey - cy) ** 2)
    if (projectedRadius < ZOOM_HIDE_PX) { el.style.display = 'none'; return }
    el.style.display = 'block'

    // Scale so the outer ring SVG radius (SVG_PX × 0.44) maps to
    // RING_FACTORS[2] × projected node radius on screen.
    const outerTargetPx = projectedRadius * RING_FACTORS[2]
    const cssScale      = outerTargetPx / (SVG_PX * 0.44)

    const { hoveredNodeId } = useGalaxyState.getState()
    const hovered = hoveredNodeId === node.project.id
    const opacity = hovered ? HOVER_OPACITY : BASE_OPACITY

    el.style.width     = `${SVG_PX}px`
    el.style.height    = `${SVG_PX}px`
    el.style.opacity   = `${opacity}`
    el.style.transform = `translate(-50%, -50%) scale(${cssScale})`
  })

  return (
    <Html
      position={[pos.x, pos.y, pos.z]}
      style={{ pointerEvents: 'none' }}
      zIndexRange={[0, 10]}
      occlude={false}
    >
      <div
        ref={wrapRef}
        style={{ transformOrigin: 'center center', willChange: 'transform, opacity', lineHeight: 0 }}
      >
        <GaugeSVG
          cpi={cpi} spi={spi} riskVal={rVal}
          showCpi={showCpi} showSpi={showSpi} showRisk={showRisk}
        />
      </div>
    </Html>
  )
}

// ── Scene component ───────────────────────────────────────────
// TIMELINE LOGIC:
//   past    → use snapshot CPI/SPI approximation
//   present → use project current CPI/SPI
//   future  → use ensemble forecast at selected percentile
//             (p50 / p80 / p90 based on TimelineSlider percentile toggle)
export default function RadialGauges() {
  const layout = getSpatialLayout()
  const nodes  = galaxyGraph.nodes

  const { activeFilters, viewMode, currentMonth, percentile } = useGalaxyState()
  const { ragFilter, breachFilter, reviewNoteActive,
          soFilter, phaseFilter, programmeFilter, hrLevelFilter,
          gaugeArcs } = activeFilters

  const showCpi  = gaugeArcs.has('cpi'  as GaugeArc)
  const showSpi  = gaugeArcs.has('spi'  as GaugeArc)
  const showRisk = gaugeArcs.has('risk' as GaugeArc)

  // Note: intentionally no early return when all arcs are disabled.
  // Returning null would unmount all 100 Html portals and black out the canvas.
  // When all arcs are off the NodeGauge components stay mounted but render
  // nothing visible — the dark track segments blend into the space background.

  // How far into the future are we?
  const futureMonthsAhead = useMemo(() => {
    if (viewMode !== 'future') return 0
    const [yr, mo] = currentMonth.split('-').map(Number)
    // t0 = 2025-03 (matches ensemble config)
    return Math.max(1, (yr - 2025) * 12 + (mo - 3))
  }, [viewMode, currentMonth])

  return (
    <>
      {nodes.map(node => {
        const pos = layout[node.project.id]
        if (!pos) return null
        if (!nodePassesFilters(node, {
          ragFilter, breachFilter, reviewNoteActive,
          soFilter, phaseFilter, programmeFilter, hrLevelFilter,
        })) return null

        let cpi = node.project.cpi
        let spi = node.project.spi

        if (viewMode === 'past') {
          // Use nearest temporal snapshot
          const snap = node.snapshots.find(s => s.month === currentMonth)
          if (snap) {
            const f = snap.ragOverall === 'GREEN' ? 1.04
                    : snap.ragOverall === 'AMBER'  ? 0.95 : 0.87
            cpi = Math.max(0, Math.min(1.2, node.project.cpi * f))
            spi = Math.max(0, Math.min(1.2, node.project.spi * f))
          }
        } else if (viewMode === 'future') {
          // Use ensemble forecast at selected percentile
          const monthsAhead = Math.min(futureMonthsAhead, 12)
          const forecast = ensembleForecast(node.project.id, monthsAhead)
          if (forecast && forecast.p50.length > 0) {
            const idx = Math.min(monthsAhead - 1, forecast.p50.length - 1)
            // Choose percentile array: p50 is CPI, p80/p90 are downside scenarios
            const cpiSeries = percentile === 80 ? forecast.p80
                            : percentile === 90 ? forecast.p90
                            : forecast.p50
            // Ensemble models CPI — approximate SPI as slightly more optimistic
            // (SPI typically recovers faster than CPI in defence projects)
            const forecastCpi = Math.max(0, cpiSeries[idx])
            const forecastSpi = Math.max(0, forecastCpi * 1.03)  // SPI slightly better
            cpi = forecastCpi
            spi = forecastSpi
          }
        }
        // viewMode === 'present': use raw project values (already set above)

        return (
          <NodeGauge
            key={node.project.id}
            node={node}
            pos={pos}
            worldRadius={budgetToRadius(node.project.budget)}
            showCpi={showCpi} showSpi={showSpi} showRisk={showRisk}
            cpi={cpi} spi={spi}
          />
        )
      })}
    </>
  )
}
