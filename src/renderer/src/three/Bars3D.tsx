import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Limitador, type Fx } from './Scene3D'

function Bar({ x, h, highlight, instant }: { x: number; h: number; highlight: boolean; instant: boolean }) {
  const ref = useRef<THREE.Mesh>(null)
  const target = Math.max(0.06, h)
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    m.scale.y = instant ? target : THREE.MathUtils.lerp(m.scale.y, target, Math.min(1, dt * 4))
    m.position.y = m.scale.y / 2
  })
  return (
    <mesh ref={ref} position={[x, 0, 0]} scale={[1, 0.01, 1]}>
      <boxGeometry args={[0.55, 1, 0.55]} />
      <meshStandardMaterial
        color={highlight ? '#1cf874' : '#1b7a42'}
        emissive={highlight ? '#1cf874' : '#0f4d28'}
        emissiveIntensity={highlight ? 0.65 : 0.4}
        metalness={0.35}
        roughness={0.22}
        transparent
        opacity={0.95}
      />
    </mesh>
  )
}

function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!ref.current) return
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, -0.35 + state.pointer.x * 0.25, 0.05)
  })
  return <group ref={ref}>{children}</group>
}

/**
 * Gráfico de barras 3D dos envios dos últimos 7 dias.
 * Só redesenha quando precisa: alguns segundos depois que os números mudam e
 * enquanto o mouse está em cima. Parado, não gasta processador.
 */
export default function Bars3D({ values, fx }: { values: number[]; fx: Fx }) {
  const max = Math.max(1, ...values)
  const n = values.length
  const chave = values.join(',')
  const [crescendo, setCrescendo] = useState(true)
  const [mouse, setMouse] = useState(false)
  useEffect(() => {
    setCrescendo(true)
    const t = setTimeout(() => setCrescendo(false), 2500)
    return () => clearTimeout(t)
  }, [chave])
  const instant = fx === 'desligado'
  const animar = !instant && (crescendo || mouse)
  return (
    <div style={{ width: '100%', height: '100%' }} onMouseEnter={() => setMouse(true)} onMouseLeave={() => setMouse(false)}>
      <Canvas
        camera={{ position: [0, 2.2, 5.2], fov: 40 }}
        dpr={[1, 1.5]}
        frameloop="demand"
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      >
        {animar && <Limitador fps={fx === 'completo' ? 60 : 30} />}
        <ambientLight intensity={0.55} />
        <pointLight position={[3, 5, 4]} intensity={55} color="#eafff2" />
        <pointLight position={[-4, 2, -2]} intensity={35} color="#1cf874" />
        <Rig>
          <group position={[0, -1, 0]}>
            <RoundedBox args={[n * 0.85 + 0.6, 0.12, 1.4]} radius={0.05} position={[0, -0.06, 0]}>
              <meshStandardMaterial color="#222222" metalness={0.55} roughness={0.35} />
            </RoundedBox>
            {values.map((v, i) => (
              <Bar key={i} x={(i - (n - 1) / 2) * 0.85} h={(v / max) * 2.6} highlight={i === n - 1} instant={instant} />
            ))}
          </group>
        </Rig>
      </Canvas>
    </div>
  )
}
