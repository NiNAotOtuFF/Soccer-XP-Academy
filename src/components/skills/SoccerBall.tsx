"use client";

import { forwardRef, useMemo } from "react";
import * as THREE from "three";

/** Classic black-and-white panel soccer ball (canvas texture). */
export function createSoccerBallTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(
    size * 0.35,
    size * 0.3,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.7
  );
  grad.addColorStop(0, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0.08)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const drawPentagon = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = "#141414";
    ctx.fill();
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = Math.max(1, size / 256);
    ctx.stroke();
  };

  const drawHexRing = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = "#222222";
    ctx.lineWidth = Math.max(1.5, size / 180);
    ctx.stroke();
  };

  const patches: [number, number, number][] = [
    [0.5, 0.22, 0.07],
    [0.22, 0.42, 0.065],
    [0.78, 0.4, 0.065],
    [0.35, 0.72, 0.06],
    [0.68, 0.7, 0.06],
    [0.5, 0.5, 0.055],
  ];
  for (const [ux, uy, ur] of patches) {
    drawPentagon(ux * size, uy * size, ur * size);
    drawHexRing(ux * size, uy * size, ur * size * 1.85);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

let sharedBallTexture: THREE.CanvasTexture | null = null;
function getSharedBallTexture() {
  if (!sharedBallTexture) sharedBallTexture = createSoccerBallTexture(128);
  return sharedBallTexture;
}

type SoccerBallProps = {
  radius?: number;
  castShadow?: boolean;
  position?: [number, number, number];
};

/** Drop-in soccer ball mesh for skill challenges. */
export const SoccerBall = forwardRef<THREE.Mesh, SoccerBallProps>(
  function SoccerBall({ radius = 0.2, castShadow = false, position }, ref) {
    const texture = useMemo(() => getSharedBallTexture(), []);

    return (
      <mesh ref={ref} castShadow={castShadow} position={position}>
        <sphereGeometry args={[radius, 16, 16]} />
        <meshStandardMaterial map={texture} roughness={0.45} metalness={0.05} />
      </mesh>
    );
  }
);
