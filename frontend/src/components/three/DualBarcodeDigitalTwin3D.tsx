import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';

export type TwinPhase = 'SCAN_MFG' | 'PRINT_LABEL' | 'POS_CHECKOUT';

interface DualBarcodeDigitalTwinProps {
  productName?: string;
  manufacturerBarcode?: string;
  storeBarcode?: string;
  sellingPrice?: number;
  discountPercent?: number;
  netPrice?: number;
  mfgDate?: string;
  expiryDate?: string;
  phase: TwinPhase;
}

function createLabelTexture(
  title: string,
  subtitle: string,
  barcodeText: string,
  accentColor: string,
  footerText: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, canvas.width, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillText(title.slice(0, 28), 20, 35);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText(subtitle.slice(0, 34), 20, 92);

  // Draw deterministic crisp barcode bars
  const barsAreaW = 450;
  const startX = 31;
  let x = startX;
  for (let i = 0; i < 64; i++) {
    const ch = barcodeText.charCodeAt(i % Math.max(1, barcodeText.length)) || 48;
    const w = ((ch + i) % 3) * 2.4 + 2.2;
    if (i % 2 === 0 && x + w < startX + barsAreaW) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, 114, w, 110);
    }
    x += w + 2.5;
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(barcodeText || 'SCAN-BARCODE', 256, 255);

  ctx.fillStyle = '#475569';
  ctx.font = '18px Inter, sans-serif';
  ctx.fillText(footerText.slice(0, 42), 256, 294);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const ProductTwinScene: React.FC<DualBarcodeDigitalTwinProps> = ({
  productName = 'Abhitechdecrypt Supermarket Item',
  manufacturerBarcode = '8901058852424',
  storeBarcode = 'ADM2612061003',
  sellingPrice = 290,
  discountPercent = 8,
  netPrice = 266.8,
  mfgDate = '2026-11-01',
  expiryDate = '2027-09-01',
  phase,
}) => {
  const boxGroup = useRef<THREE.Group>(null);
  const labelRef = useRef<THREE.Mesh>(null);
  const laserRef = useRef<THREE.Mesh>(null);

  const frontTex = useMemo(
    () =>
      createLabelTexture(
        'ABHITECHDECRYPT STORE LABEL',
        `${productName}`,
        storeBarcode,
        '#059669',
        `MRP ₹${sellingPrice} | ${discountPercent}% OFF -> ₹${netPrice.toFixed(2)}`
      ),
    [productName, storeBarcode, sellingPrice, discountPercent, netPrice]
  );

  const backTex = useMemo(
    () =>
      createLabelTexture(
        'MANUFACTURER BARCODE',
        `MFG: ${mfgDate || 'N/A'} | EXP: ${expiryDate || 'N/A'}`,
        manufacturerBarcode,
        '#0284c7',
        'Scan at Stock-In to auto-load item & dates'
      ),
    [manufacturerBarcode, mfgDate, expiryDate]
  );

  useEffect(() => {
    return () => {
      frontTex.dispose();
      backTex.dispose();
    };
  }, [frontTex, backTex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (boxGroup.current) {
      const targetRotY = phase === 'SCAN_MFG' ? Math.PI : 0;
      boxGroup.current.rotation.y = THREE.MathUtils.lerp(
        boxGroup.current.rotation.y,
        targetRotY + Math.sin(t * 0.8) * 0.14,
        0.08
      );
    }
    if (labelRef.current) {
      const targetZ = phase === 'PRINT_LABEL' ? 0.56 + Math.abs(Math.sin(t * 2)) * 0.25 : 0.56;
      labelRef.current.position.z = THREE.MathUtils.lerp(labelRef.current.position.z, targetZ, 0.1);
    }
    if (laserRef.current) {
      laserRef.current.position.y = Math.sin(t * 3.5) * 0.6;
    }
  });

  const laserColor = phase === 'SCAN_MFG' ? '#38bdf8' : phase === 'PRINT_LABEL' ? '#f59e0b' : '#10b981';

  return (
    <group>
      <Float speed={1.8} rotationIntensity={0.12} floatIntensity={0.35}>
        <group ref={boxGroup}>
          <RoundedBox args={[1.7, 2.0, 1.1]} radius={0.07} smoothness={4}>
            <meshStandardMaterial color="#162238" metalness={0.3} roughness={0.4} />
          </RoundedBox>

          {/* Front Store Label Sticker */}
          <mesh ref={labelRef} position={[0, 0, 0.56]}>
            <planeGeometry args={[1.45, 0.92]} />
            <meshStandardMaterial map={frontTex} roughness={0.25} />
          </mesh>

          {/* Back Manufacturer Barcode */}
          <mesh position={[0, 0, -0.56]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.45, 0.92]} />
            <meshStandardMaterial map={backTex} roughness={0.25} />
          </mesh>
        </group>
      </Float>

      {/* Active Laser Plane */}
      <mesh ref={laserRef} position={[0, 0, 0.96]}>
        <planeGeometry args={[2.4, 0.032]} />
        <meshBasicMaterial color={laserColor} transparent opacity={0.92} side={THREE.DoubleSide} />
      </mesh>
      <Sparkles count={25} scale={4.2} size={1.6} speed={0.35} color={laserColor} opacity={0.45} />
    </group>
  );
};

export const DualBarcodeDigitalTwin3D: React.FC<DualBarcodeDigitalTwinProps> = (props) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      className={`w-full h-full min-h-[260px] rounded-2xl overflow-hidden border transition-colors ${
        isLight ? 'bg-[#eef4f8] border-slate-300' : 'bg-[#070d19] border-slate-800/80'
      }`}
    >
      <Canvas camera={{ position: [0, 0.25, 3.8], fov: 42 }} dpr={[1, 2]}>
        <color attach="background" args={[isLight ? '#eef4f8' : '#070d19']} />
        <ambientLight intensity={isLight ? 1.25 : 0.9} />
        <directionalLight position={[3, 4, 5]} intensity={1.4} />
        <directionalLight position={[-3, -2, -4]} intensity={0.8} color="#38bdf8" />
        <ProductTwinScene {...props} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </div>
  );
};
