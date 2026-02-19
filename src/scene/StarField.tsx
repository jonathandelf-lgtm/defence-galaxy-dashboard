// ============================================================
// STAR FIELD — Static decorative backdrop
// 2000 tiny white points at random fixed positions in a large
// sphere (radius 3000). Purely decorative, never interactive.
// ============================================================

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const STAR_COUNT = 2000
const SPHERE_RADIUS = 3000

// Seeded pseudo-random for deterministic star positions
function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff
    return s / 0x7fffffff
  }
}

export default function StarField() {
  const pointsRef = useRef<THREE.Points>(null)

  const { positions, sizes } = useMemo(() => {
    const rand = seededRandom(42)
    const pos = new Float32Array(STAR_COUNT * 3)
    const sz = new Float32Array(STAR_COUNT)

    for (let i = 0; i < STAR_COUNT; i++) {
      // Uniform distribution on sphere surface
      const theta = rand() * 2 * Math.PI
      const phi = Math.acos(2 * rand() - 1)
      const r = SPHERE_RADIUS * (0.7 + rand() * 0.3)  // vary radius slightly

      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.cos(phi)
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      sz[i] = 0.5 + rand() * 1.5  // vary star sizes
    }
    return { positions: pos, sizes: sz }
  }, [])

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    return geo
  }, [positions, sizes])

  const material = useMemo(() => {
    return new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  }, [])

  // Very slow rotation for subtle parallax
  useFrame((_state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.002
    }
  })

  return (
    <points ref={pointsRef} geometry={geometry} material={material} />
  )
}
