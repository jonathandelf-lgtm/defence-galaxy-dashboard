import { useMemo } from 'react'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'

export default function OrbitalRings() {
    const layout = useMemo(() => getSpatialLayout(), [])
    const { programmes, nodes } = galaxyGraph

    const ringGeometries = useMemo(() => {
        const rings: Array<{ id: string; centre: { x: number; y: number; z: number }; radius: number }> = []

        for (const pgm of programmes) {
            const centre = layout[pgm.id]
            if (!centre) continue

            const memberNodes = nodes.filter(n => n.project.programmeId === pgm.id)

            memberNodes.forEach((node, i) => {
                const pos = layout[node.project.id]
                if (!pos) return

                const dx = pos.x - centre.x
                const dz = pos.z - centre.z
                const radius = Math.sqrt(dx * dx + dz * dz)

                rings.push({
                    id: node.project.id,
                    centre,
                    radius
                })
            })
        }
        return rings
    }, [programmes, nodes, layout])

    return (
        <group>
            {ringGeometries.map(ring => (
                <mesh
                    key={`ring-${ring.id}`}
                    position={[ring.centre.x, ring.centre.y, ring.centre.z]}
                    rotation={[-Math.PI / 2, 0, 0]}
                >
                    <ringGeometry args={[ring.radius - 0.5, ring.radius + 0.5, 64]} />
                    <meshBasicMaterial
                        color="#44bbff"
                        transparent
                        opacity={0.15}
                        side={THREE.DoubleSide}
                        depthWrite={false}
                    />
                </mesh>
            ))}
        </group>
    )
}
