"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useGameStore } from "@/store/gameStore";
import { GlassCard } from "@/components/ui";
import { SoccerBall } from "@/components/skills/SoccerBall";

const CHANCES = 5;
const HIT_XP = 30;
const MISS_XP = -10;
/** Arrow sweeps ± this many radians from center */
const SWEEP = 0.85;
/** How close (radians) the arrow must be to center to count as a hit */
const HIT_WINDOW = 0.11;
/** Moderate sweep speed */
const SWEEP_SPEED = 2.1;

type Phase = "ready" | "flying" | "done";

export function PassingAccuracyGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [ballFlight, setBallFlight] = useState<{
    angle: number;
    t: number;
  } | null>(null);
  const finishedRef = useRef(false);
  const hitsRef = useRef(0);

  const arrowAngleRef = useRef(0);
  const dirRef = useRef(1);
  const phaseRef = useRef<Phase>("ready");
  const meterDotRef = useRef<HTMLDivElement>(null);

  const onPass = useCallback(() => {
    if (phaseRef.current !== "ready" || finishedRef.current) return;
    const angle = arrowAngleRef.current;
    const hit = Math.abs(angle) <= HIT_WINDOW;
    phaseRef.current = "flying";
    setPhase("flying");
    setBallFlight({ angle, t: 0 });

    const xp = hit ? HIT_XP : MISS_XP;
    addXp(xp, hit ? "Passing Accuracy — Hit!" : "Passing Accuracy — Miss");
    setNetXp((n) => n + xp);
    if (hit) {
      hitsRef.current += 1;
      setHits(hitsRef.current);
    } else {
      setMisses((m) => m + 1);
    }
    setFeedback(hit ? `HIT! +${HIT_XP} XP` : `MISS ${MISS_XP} XP`);

    window.setTimeout(() => {
      setAttempt((prev) => {
        const nextAttempt = prev + 1;
        setBallFlight(null);
        setFeedback(null);
        if (nextAttempt >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("pass-accuracy", hitsRef.current * 20, 0);
        } else {
          phaseRef.current = "ready";
          setPhase("ready");
        }
        return nextAttempt;
      });
    }, 900);
  }, [addXp, recordSkillChallenge]);

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Passing Accuracy</h2>
            <p className="text-xs text-white/50">
              Wait for the arrow to line up with the small gate, then pass.
            </p>
          </div>
          <div className="flex gap-3 text-sm">
            <span className="stat-pill">
              Chance {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">Hits {hits}</span>
            <span className="stat-pill">Misses {misses}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div className="relative h-[420px] w-full bg-pitch-950">
          <Canvas
            camera={{ position: [0, 7.5, 9], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (phase === "ready") onPass();
            }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.7} />
            <directionalLight
              position={[6, 12, 4]}
              intensity={1.1}
            />
            <Pitch />
            <SmallGate />
            <AimArrow
              enabled={phase === "ready"}
              onAngle={(a) => {
                arrowAngleRef.current = a;
                if (meterDotRef.current) {
                  const pct = ((a + SWEEP) / (SWEEP * 2)) * 100;
                  meterDotRef.current.style.left = `${pct}%`;
                }
              }}
              dirRef={dirRef}
            />
            <Ball flight={ballFlight} />
          </Canvas>

          {feedback && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-6 text-center font-display text-3xl ${
                feedback.startsWith("HIT") ? "text-gold-400" : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}

          {phase === "ready" && (
            <div className="pointer-events-none absolute bottom-4 left-0 right-0 text-center text-sm text-white/70">
              Click the pitch or press{" "}
              <kbd className="rounded bg-white/10 px-2 py-0.5">Space</kbd> when the arrow
              points at the gate
              <AimMeter meterDotRef={meterDotRef} />
            </div>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
        {phase === "ready" && (
          <button type="button" className="btn-primary" onClick={onPass}>
            Pass
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="btn-primary" onClick={onExit}>
            Back to Skills ({hits}/{CHANCES} hits · {netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
        {phase !== "done" && (
          <button type="button" className="btn-secondary" onClick={onExit}>
            Quit ({netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
      </div>

      <SpaceToPass enabled={phase === "ready"} onPass={onPass} />
    </div>
  );
}

function SpaceToPass({ enabled, onPass }: { enabled: boolean; onPass: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!enabled) return;
      if (e.code === "Space") {
        e.preventDefault();
        onPass();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, onPass]);
  return null;
}

function AimMeter({
  meterDotRef,
}: {
  meterDotRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="mx-auto mt-3 h-2 w-56 overflow-hidden rounded-full bg-white/15">
      <div className="relative h-full w-full">
        <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-emerald-400/80" />
        <div
          ref={meterDotRef}
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400"
          style={{ left: "50%" }}
        />
      </div>
    </div>
  );
}

function Pitch() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[14, 18]} />
        <meshStandardMaterial color="#1b5e20" />
      </mesh>
      {/* center circle hint */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 3]}>
        <ringGeometry args={[1.1, 1.18, 48]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 3]}>
        <planeGeometry args={[0.08, 10]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.25} />
      </mesh>
    </group>
  );
}

function SmallGate() {
  // Small gate ahead of the player (negative Z toward camera? player at +z)
  // Gate at z = -5
  const z = -5.2;
  return (
    <group position={[0, 0, z]}>
      <mesh position={[-0.55, 0.55, 0]} castShadow>
        <boxGeometry args={[0.12, 1.1, 0.12]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      <mesh position={[0.55, 0.55, 0]} castShadow>
        <boxGeometry args={[0.12, 1.1, 0.12]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[1.22, 0.12, 0.12]} />
        <meshStandardMaterial color="#ffc107" />
      </mesh>
      {/* target plane (invisible aid for vibe) */}
      <mesh position={[0, 0.55, 0.05]}>
        <planeGeometry args={[0.9, 1.0]} />
        <meshBasicMaterial color="#ffc107" transparent opacity={0.12} />
      </mesh>
    </group>
  );
}

function AimArrow({
  enabled,
  onAngle,
  dirRef,
}: {
  enabled: boolean;
  onAngle: (a: number) => void;
  dirRef: React.MutableRefObject<number>;
}) {
  const group = useRef<THREE.Group>(null);
  const angle = useRef(0);

  useFrame((_, dt) => {
    if (!enabled) return;
    angle.current += dirRef.current * SWEEP_SPEED * dt;
    if (angle.current > SWEEP) {
      angle.current = SWEEP;
      dirRef.current = -1;
    } else if (angle.current < -SWEEP) {
      angle.current = -SWEEP;
      dirRef.current = 1;
    }
    if (group.current) group.current.rotation.y = angle.current;
    onAngle(angle.current);
  });

  return (
    <group ref={group} position={[0, 0.05, 3.2]}>
      {/* shaft */}
      <mesh position={[0, 0.08, -1.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 2.2, 12]} />
        <meshStandardMaterial color="#ffc107" emissive="#b8860b" emissiveIntensity={0.35} />
      </mesh>
      {/* tip pointing toward gate (local -Z) */}
      <mesh position={[0, 0.08, -2.35]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.18, 0.45, 12]} />
        <meshStandardMaterial color="#ffe082" emissive="#ffc107" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

function Ball({ flight }: { flight: { angle: number; t: number } | null }) {
  const mesh = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);
  const angleRef = useRef(0);

  useFrame((_, dt) => {
    if (!mesh.current) return;
    if (!flight) {
      tRef.current = 0;
      mesh.current.position.set(0, 0.18, 3.2);
      return;
    }
    if (flight.angle !== angleRef.current && flight.t === 0) {
      angleRef.current = flight.angle;
      tRef.current = 0;
    }
    tRef.current = Math.min(1, tRef.current + dt * 1.6);
    const t = tRef.current;
    const dist = 8.2;
    const x = Math.sin(angleRef.current) * dist * t;
    const z = 3.2 - Math.cos(angleRef.current) * dist * t;
    const y = 0.18 + Math.sin(t * Math.PI) * 0.55;
    mesh.current.position.set(x, y, z);
    mesh.current.rotation.x += dt * 8;
  });

  return (
    <SoccerBall ref={mesh} radius={0.18} position={[0, 0.18, 3.2]} />
  );
}
