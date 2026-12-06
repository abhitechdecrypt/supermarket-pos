import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Html } from '@react-three/drei';
import { AisleHealth } from '../../types/pos';
import { useTheme } from '../../context/ThemeContext';

interface SupermarketAisle3DProps {
  aisles: AisleHealth[];
  onSelectAisle?: (category: string) => void;
}

const AisleRack: React.FC<{
  aisle: AisleHealth;
  position: [number, number, number];
  onSelect?: (cat: string) => void;
}> = ({ aisle, position, onSelect }) => {
  const [hovered, setHovered] = useState(false);

  const statusColor =
    aisle.expiryAlerts > 0
      ? '#f43f5e'
      : aisle.lowStockItems > 0
      ? '#f59e0b'
      : aisle.colorHex || '#10b981';

  const crateLayers = Math.min(4, Math.max(1, Math.ceil(aisle.units / 15)));

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(aisle.category);
      }}
    >
      {/* Rack base */}
      <RoundedBox args={[1.45, 0.14, 0.9]} position={[0, -0.7, 0]} radius={0.03}>
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
      </RoundedBox>

      {/* Upright posts */}
      {[-0.65, 0.65].map((px, i) => (
        <mesh key={i} position={[px, 0.2, -0.35]}>
          <boxGeometry args={[0.08, 1.85, 0.08]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}

      {/* Glowing status header bar */}
      <mesh position={[0, 1.12, 0.15]}>
        <boxGeometry args={[1.38, 0.14, 0.12]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={hovered ? 1.8 : 0.9}
        />
      </mesh>

      {/* Stock crates stacked dynamically by unit count */}
      {Array.from({ length: crateLayers }).map((_, idx) => (
        <RoundedBox
          key={idx}
          args={[1.15, 0.28, 0.62]}
          position={[0, -0.44 + idx * 0.36, 0]}
          radius={0.04}
        >
          <meshStandardMaterial
            color={hovered ? '#e2e8f0' : statusColor}
            metalness={0.25}
            roughness={0.4}
            transparent
            opacity={0.88}
          />
        </RoundedBox>
      ))}

      {/* Floating crisp HTML label */}
      <Html position={[0, 1.48, 0]} center distanceFactor={7}>
        <div
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-all ${
            hovered
              ? 'bg-slate-900/95 border-emerald-400 text-white scale-105 shadow-lg'
              : 'bg-slate-950/80 border-slate-700/80 text-slate-200'
          }`}
        >
          <span className="font-mono font-bold text-emerald-400 mr-1">{aisle.aisleCode}</span>
          {aisle.category.split(' ')[0]} · <span className="font-mono">{aisle.units}u</span>
        </div>
      </Html>
    </group>
  );
};

export const SupermarketAisle3D: React.FC<SupermarketAisle3DProps> = ({ aisles, onSelectAisle }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const spacing = 2.05;
  const startX = -((aisles.length - 1) * spacing) / 2;

  return (
    <div
      className={`w-full h-[310px] rounded-2xl overflow-hidden border relative transition-colors ${
        isLight ? 'bg-[#eef4f8] border-slate-300' : 'bg-[#070d19] border-slate-800/80'
      }`}
    >
      <Canvas camera={{ position: [0, 2.3, 6.2], fov: 44 }} dpr={[1, 2]}>
        <color attach="background" args={[isLight ? '#eef4f8' : '#070d19']} />
        <ambientLight intensity={isLight ? 1.15 : 0.75} />
        <directionalLight position={[5, 8, 5]} intensity={1.5} />
        <pointLight position={[-4, 3, 2]} intensity={1.1} color="#10b981" />

        {/* Supermarket floor grid */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]}>
          <planeGeometry args={[18, 8]} />
          <meshStandardMaterial color={isLight ? '#e2e8f0' : '#0b1220'} roughness={0.8} metalness={0.2} />
        </mesh>
        <gridHelper
          args={[16, 16, isLight ? '#94a3b8' : '#1e293b', isLight ? '#cbd5e1' : '#0f172a']}
          position={[0, -0.77, 0]}
        />

        {aisles.map((aisle, idx) => (
          <AisleRack
            key={aisle.category}
            aisle={aisle}
            position={[startX + idx * spacing, 0, 0]}
            onSelect={onSelectAisle}
          />
        ))}

        <OrbitControls enablePan={false} minDistance={4} maxDistance={9} maxPolarAngle={Math.PI / 2.15} />
      </Canvas>
    </div>
  );
};
