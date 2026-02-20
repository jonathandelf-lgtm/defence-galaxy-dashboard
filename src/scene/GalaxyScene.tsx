// ============================================================
// GALAXY SCENE — Main Three.js canvas
// WASD keys pan the orbit target. Mouse drag orbits.
// ============================================================

import React, { Suspense, useState, useMemo, useRef, useEffect } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, PerspectiveCamera } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import StarField from './StarField'
import NodeMesh from './NodeMesh'
import ProgrammeHalos from './ProgrammeHalos'
import EdgeLines from './EdgeLines'
import NodeLabels from './NodeLabels'
import RadialGauges from './RadialGauge'
import SupplierNodes from './SupplierNodes'
import OrbitalRings from './OrbitalRings'
import { galaxyGraph } from '../data/assembler'
import { useGalaxyState } from '../hooks/useGalaxyState'

// ── WASD Camera Pan ───────────────────────────────────────────
// Runs inside the Canvas so it has access to useThree/useFrame.
function WASDController({ controlsRef }: { controlsRef: React.RefObject<OrbitControlsImpl> }) {
  const { camera } = useThree()
  const keysRef = useRef(new Set<string>())

  useEffect(() => {
    const keys = keysRef.current
    const down = (e: KeyboardEvent) => keys.add(e.key.toLowerCase())
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useFrame((_, delta) => {
    const ctrl = controlsRef.current
    const keys = keysRef.current
    if (!ctrl) return
    if (!keys.has('w') && !keys.has('a') && !keys.has('s') && !keys.has('d')) return

    // Pan speed scales with camera distance to target for feel consistency
    const dist = camera.position.distanceTo(ctrl.target)
    const speed = dist * 0.6 * delta

    // Build camera-relative right and up vectors (projected onto XZ plane for pan)
    const right = new THREE.Vector3()
    const forward = new THREE.Vector3()
    camera.getWorldDirection(forward)
    right.crossVectors(forward, camera.up).normalize()
    // Pan in the horizontal plane only — project forward onto XZ
    forward.y = 0; forward.normalize()
    right.y = 0; right.normalize()

    const move = new THREE.Vector3()
    if (keys.has('w')) move.addScaledVector(forward, speed)
    if (keys.has('s')) move.addScaledVector(forward, -speed)
    if (keys.has('a')) move.addScaledVector(right, -speed)
    if (keys.has('d')) move.addScaledVector(right, speed)

    ctrl.target.add(move)
    camera.position.add(move)
    ctrl.update()
  })

  return null
}

// ── Lights ────────────────────────────────────────────────────
const SO_LIGHTS: Array<{ pos: [number, number, number]; colour: string }> = [
  { pos: [-320, 80, -180], colour: '#ffaa00' },
  { pos: [280, -120, 240], colour: '#ffaa00' },
  { pos: [-180, -280, 120], colour: '#ff3355' },
  { pos: [180, 200, -300], colour: '#ffaa00' },
  { pos: [320, 320, 200], colour: '#ffaa00' },
  { pos: [-100, -80, 320], colour: '#ffaa00' },
]
function SceneLights() {
  return (
    <>
      <ambientLight intensity={0.2} />
      {SO_LIGHTS.map((l, i) => (
        <pointLight key={i} position={l.pos} color={l.colour} intensity={1.5} distance={600} decay={2} />
      ))}
      <pointLight position={[0, 600, 0]} color="#334466" intensity={0.8} distance={1500} />
      <pointLight position={[0, -600, 0]} color="#221133" intensity={0.5} distance={1500} />
    </>
  )
}

// ── Tooltip state ─────────────────────────────────────────────
interface TooltipState {
  visible: boolean; x: number; y: number
  name: string; shortName: string; rag: string; budget: number; programme: string
}

// Helper to manage camera transitions
function CameraFocusController({ target, isMoving, controlsRef, offsetDistance }: {
  target: THREE.Vector3 | null,
  isMoving: boolean,
  controlsRef: React.RefObject<any>,
  offsetDistance: number
}) {
  const { camera } = useThree()

  useFrame((state, delta) => {
    if (!isMoving || !target || !controlsRef.current) return

    // 1. Interpolate OrbitControls target
    const currentTarget = controlsRef.current.target
    currentTarget.lerp(target, 0.1)

    // 2. Interpolate Camera Position (to create a "zoom" effect)
    // We want to be at 'offsetDistance' from the target
    const direction = new THREE.Vector3().subVectors(camera.position, target).normalize()
    const desiredPosition = new THREE.Vector3().copy(target).add(direction.multiplyScalar(offsetDistance))

    camera.position.lerp(desiredPosition, 0.1)

    // 3. Stop moving if we are very close
    if (currentTarget.distanceTo(target) < 0.1 && camera.position.distanceTo(desiredPosition) < 1) {
      // Logic managed by parent
    }
  })

  return null
}

export default function GalaxyScene() {
  const [tooltip, setTooltip] = useState<TooltipState>({ visible: false, x: 0, y: 0, name: '', shortName: '', rag: 'AMBER', budget: 0, programme: '' })

  const controlsRef = useRef<OrbitControlsImpl>(null)
  const [focusState, setFocusState] = useState<{ target: THREE.Vector3 | null, isMoving: boolean, offset: number }>({
    target: null,
    isMoving: false,
    offset: 200
  })

  const { setSelectedNodeId, setHoveredNodeId, activeFilters } = useGalaxyState()
  const { visibleEdgeTypes, labelLevel } = activeFilters

  const handleNodeClick = (nodeId: string) => {
    setSelectedNodeId(nodeId)
  }

  const handleNodeHover = (nodeId: string | null) => {
    setHoveredNodeId(nodeId)
    if (!nodeId) { setTooltip(t => ({ ...t, visible: false })); return }
    const node = galaxyGraph.nodes.find(n => n.project.id === nodeId)
    if (node) {
      const prog = galaxyGraph.programmes.find(p => p.id === node.project.programmeId)
      setTooltip({
        visible: true, x: 0, y: 0,
        name: node.project.fullName,
        shortName: node.project.shortName,
        rag: node.project.ragOverall,
        budget: node.project.budget,
        programme: prog?.title ?? '',
      })
    }
  }

  const handleProgrammeHover = (pgmId: string | null) => {
    setHoveredNodeId(pgmId)
    if (!pgmId) { setTooltip(t => ({ ...t, visible: false })); return }
    const pgm = galaxyGraph.programmes.find(p => p.id === pgmId)
    if (pgm) {
      const so = galaxyGraph.strategicObjectives.find(s => s.id === pgm.strategicObjectiveId)
      // Calculate total programme budget
      const pgmNodes = galaxyGraph.nodes.filter(n => n.project.programmeId === pgm.id)
      const totalBudget = pgmNodes.reduce((acc, curr) => acc + curr.project.budget, 0)

      setTooltip({
        visible: true, x: 0, y: 0,
        name: pgm.title,
        shortName: pgm.id,
        rag: pgm.ragStatus,
        budget: totalBudget,
        programme: so?.title ?? '',
      })
    }
  }

  const handleFocus = (pos: { x: number, y: number, z: number } | THREE.Vector3, offset: number) => {
    const target = (pos instanceof THREE.Vector3) ? pos : new THREE.Vector3(pos.x, pos.y, pos.z)
    setFocusState({ target, isMoving: true, offset })

    // Stop moving after 1.5s (lerp will be finished)
    setTimeout(() => {
      setFocusState(prev => ({ ...prev, isMoving: false }))
    }, 1500)
  }

  const handleSupplierHover = (supId: string | null) => {
    setHoveredNodeId(supId)
    if (!supId) { setTooltip(t => ({ ...t, visible: false })); return }
    const sup = galaxyGraph.suppliers.find(s => s.id === supId)
    if (sup) {
      const linkedCount = galaxyGraph.nodes.filter(n => n.project.supplierId === sup.id).length
      setTooltip({
        visible: true, x: 0, y: 0,
        name: sup.name,
        shortName: sup.name,
        rag: sup.ragOverall,
        budget: 0,
        programme: `${sup.type} · ${sup.country} · ${linkedCount} projects`,
      })
    }
  }

  const handleSupplierClick = (supId: string) => {
    setSelectedNodeId(supId)
  }

  const handleMouseMove = (e: React.MouseEvent) =>
    setTooltip(t => ({ ...t, x: e.clientX + 14, y: e.clientY - 40 }))

  const tc = tooltip.rag === 'GREEN' ? '#00ee66' : tooltip.rag === 'RED' ? '#ff2244' : '#ffaa00'

  return (
    <div
      style={{ width: '100%', height: '100%', position: 'relative', background: '#05080f', zIndex: 0 }}
      onMouseMove={handleMouseMove}
    >
      {/* WASD hint */}
      <div style={{
        position: 'fixed', bottom: 80, right: 16,
        fontSize: 9, color: 'rgba(255,255,255,0.2)',
        fontFamily: 'monospace', letterSpacing: '0.08em',
        pointerEvents: 'none', zIndex: 50,
      }}>
        W A S D — pan · scroll — zoom · drag — orbit
      </div>

      <Canvas
        camera={{ position: [0, 80, 900], fov: 55, near: 1, far: 12000 }}
        style={{ background: '#05080f' }}
        gl={{ antialias: true, alpha: false, toneMapping: 0 }}
      >
        <color attach="background" args={['#05080f']} />
        <SceneLights />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.05}
          minDistance={50}
          maxDistance={10000}
        />

        <WASDController controlsRef={controlsRef} />

        <CameraFocusController
          target={focusState.target}
          isMoving={focusState.isMoving}
          controlsRef={controlsRef}
          offsetDistance={focusState.offset}
        />

        <Suspense fallback={null}>
          <StarField />
          <OrbitalRings />
          <ProgrammeHalos
            onProgrammeHover={handleProgrammeHover}
            onProgrammeClick={(id) => setSelectedNodeId(id)}
            onProgrammeDoubleClick={(id, pos) => handleFocus(pos, 500)}
          />
          <EdgeLines visibleTypes={visibleEdgeTypes} />
          <SupplierNodes
            onSupplierHover={handleSupplierHover}
            onSupplierClick={handleSupplierClick}
            onSupplierDoubleClick={(id, pos) => handleFocus(pos, 400)}
          />
          <NodeMesh
            onNodeClick={handleNodeClick}
            onNodeHover={handleNodeHover}
            onNodeDoubleClick={(id, pos) => handleFocus(pos, 150)}
          />
          <NodeLabels level={labelLevel} />
          <RadialGauges />
        </Suspense>
      </Canvas>

      {/* Hover tooltip */}
      {tooltip.visible && (
        <div style={{
          position: 'fixed', left: tooltip.x, top: tooltip.y,
          background: 'rgba(5,8,15,0.93)',
          border: `1px solid ${tc}`,
          borderRadius: 6, padding: '7px 12px',
          pointerEvents: 'none', zIndex: 1000, maxWidth: 300,
          fontFamily: 'monospace',
        }}>
          <div style={{ color: tc, fontWeight: 700, fontSize: 13, marginBottom: 2 }}>
            {tooltip.shortName}
          </div>
          <div style={{ color: '#ccc', fontSize: 11, marginBottom: 1 }}>
            {tooltip.name}
          </div>
          <div style={{ color: '#888', fontSize: 10 }}>
            {tooltip.programme}
            {tooltip.budget > 0 ? ` · ${tooltip.rag} · £${tooltip.budget.toFixed(0)}M` : ` · ${tooltip.rag}`}
          </div>
        </div>
      )}
    </div>
  )
}
