import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, RoundedBox, Sparkles, OrbitControls, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';

function ProductCartonWithBarcodes({ isLight }: { isLight: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const laserRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.45) * 0.65 + 0.35;
      groupRef.current.rotation.x = Math.sin(t * 0.3) * 0.1;
    }
    if (laserRef.current) {
      laserRef.current.position.y = Math.sin(t * 2.4) * 0.72;
    }
  });

  return (
    <group>
      <Float speed={2} rotationIntensity={0.25} floatIntensity={0.6}>
        <group ref={groupRef}>
          {/* Main product carton */}
          <RoundedBox args={[1.6, 2.0, 1.1]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color={isLight ? '#1e293b' : '#111d33'} metalness={0.35} roughness={0.35} />
          </RoundedBox>

          {/* Neon emerald top accent stripe */}
          <mesh position={[0, 0.76, 0.56]}>
            <planeGeometry args={[1.35, 0.22]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.2} />
          </mesh>

          {/* Front face: Store Thermal Label */}
          <group position={[0, -0.05, 0.56]}>
            <mesh>
              <planeGeometry args={[1.25, 0.95]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.2} />
            </mesh>
            {/* Simulated barcode bars on store label */}
            {Array.from({ length: 16 }).map((_, idx) => (
              <mesh key={idx} position={[-0.45 + idx * 0.06, -0.1, 0.005]}>
                <planeGeometry args={[idx % 3 === 0 ? 0.032 : 0.016, 0.42]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
            ))}
            <mesh position={[0, 0.28, 0.005]}>
              <planeGeometry args={[1.05, 0.14]} />
              <meshBasicMaterial color="#059669" />
            </mesh>
          </group>

          {/* Back face: Manufacturer Barcode */}
          <group position={[0, 0, -0.56]} rotation={[0, Math.PI, 0]}>
            <mesh>
              <planeGeometry args={[1.1, 0.72]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
            </mesh>
            {Array.from({ length: 14 }).map((_, idx) => (
              <mesh key={idx} position={[-0.38 + idx * 0.058, -0.02, 0.005]}>
                <planeGeometry args={[idx % 2 === 0 ? 0.03 : 0.015, 0.44]} />
                <meshBasicMaterial color="#1e293b" />
              </mesh>
            ))}
          </group>
        </group>
      </Float>

      {/* Sweeping laser scanner beam */}
      <mesh ref={laserRef} position={[0, 0, 0.92]}>
        <planeGeometry args={[2.5, 0.035]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function AisleSilhouettes({ isLight }: { isLight: boolean }) {
  return (
    <group position={[0, -1.8, -2.5]}>
      {[-3.4, 3.4].map((x, idx) => (
        <group key={idx} position={[x, 1.3, 0]}>
          <RoundedBox args={[1.2, 3.2, 0.7]} radius={0.04}>
            <meshStandardMaterial color={isLight ? '#cbd5e1' : '#0c1322'} metalness={0.4} roughness={0.45} />
          </RoundedBox>
          {[-0.8, 0, 0.8].map((y, j) => (
            <mesh key={j} position={[0, y, 0.36]}>
              <planeGeometry args={[1.0, 0.05]} />
              <meshStandardMaterial
                color={idx === 0 ? '#06b6d4' : '#10b981'}
                emissive={idx === 0 ? '#06b6d4' : '#10b981'}
                emissiveIntensity={isLight ? 0.8 : 1.4}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export const HeroSupermarket3D: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const bgColor = isLight ? '#e8f0f7' : '#060a12';

  return (
    <div className="w-full h-full min-h-[420px]">
      <Canvas camera={{ position: [0, 0.4, 4.4], fov: 42 }} dpr={[1, 2]}>
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 4.5, 11]} />
        <ambientLight intensity={isLight ? 1.1 : 0.65} />
        <spotLight position={[4, 6, 5]} angle={0.35} penumbra={1} intensity={2.2} color="#34d399" />
        <spotLight position={[-5, 3, 4]} angle={0.4} penumbra={1} intensity={1.4} color="#38bdf8" />
        <ProductCartonWithBarcodes isLight={isLight} />
        <AisleSilhouettes isLight={isLight} />
        <Sparkles count={45} scale={6} size={2.2} speed={0.4} color={isLight ? '#059669' : '#34d399'} opacity={0.45} />
        <Environment preset="city" />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
};
