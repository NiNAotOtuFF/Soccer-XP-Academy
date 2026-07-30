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
const SWEEP = 0.85;
const HIT_WINDOW = 0.11;
const SWEEP_SPEED = 2.1;
const TARGET_Z = -5.2;
const PLAYER_Z = 3.2;
const MOVE_SPEED = 1.35;
const MOVE_RANGE = 2.2;

type Phase = "ready" | "flying" | "done";
type MoveMode = "horizontal" | "vertical";

export function MovingTargetsGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [moveMode, setMoveMode] = useState<MoveMode>("horizontal");
  const [ballFlight, setBallFlight] = useState<{
    angle: number;
    mode: MoveMode;
    hit: boolean;
  } | null>(null);

  const finishedRef = useRef(false);
  const hitsRef = useRef(0);
  const arrowAngleRef = useRef(0);
  const dirRef = useRef(1);
  const phaseRef = useRef<Phase>("ready");
  const moveModeRef = useRef<MoveMode>("horizontal");
  const targetPosRef = useRef({ x: 0, y: 1.0 });

  const onShoot = useCallback(() => {
    if (phaseRef.current !== "ready" || finishedRef.current) return;

    const mode = moveModeRef.current;
    const angle = arrowAngleRef.current;
    const target = targetPosRef.current;
    const dist = Math.abs(PLAYER_Z - TARGET_Z);

    // Ideal aim: match Three.js yaw (local -Z after Ry)
    const ideal =
      mode === "horizontal"
        ? Math.atan2(-target.x, dist)
        : Math.atan2(target.y - 0.9, dist);

    const hit = Math.abs(angle - ideal) <= HIT_WINDOW;
    phaseRef.current = "flying";
    setPhase("flying");
    setBallFlight({ angle, mode, hit });
    setFeedback(null);

    window.setTimeout(() => {
      const xp = hit ? HIT_XP : MISS_XP;
      addXp(xp, hit ? "Moving Targets — Make!" : "Moving Targets — Miss");
      setNetXp((n) => n + xp);
      if (hit) {
        hitsRef.current += 1;
        setHits(hitsRef.current);
      } else {
        setMisses((m) => m + 1);
      }
      setFeedback(hit ? `MAKE +${HIT_XP} XP` : `MISS ${MISS_XP} XP`);
    }, 550);

    window.setTimeout(() => {
      setAttempt((prev) => {
        const nextAttempt = prev + 1;
        setBallFlight(null);
        setFeedback(null);
        if (nextAttempt >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("moving-targets", hitsRef.current * 20, 0);
        } else {
          const nextMode: MoveMode =
            nextAttempt % 2 === 0 ? "horizontal" : "vertical";
          moveModeRef.current = nextMode;
          setMoveMode(nextMode);
          dirRef.current = 1;
          arrowAngleRef.current = 0;
          phaseRef.current = "ready";
          setPhase("ready");
        }
        return nextAttempt;
      });
    }, 1100);
  }, [addXp, recordSkillChallenge]);

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Moving Targets</h2>
            <p className="text-xs text-white/50">
              Line the gold arrow up with the moving target, then shoot.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="stat-pill">
              Chance {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">
              {moveMode === "horizontal" ? "↔ Side to side" : "↕ Up & down"}
            </span>
            <span className="stat-pill">Makes {hits}</span>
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
              if (phase === "ready") onShoot();
            }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.7} />
            <directionalLight position={[6, 12, 4]} intensity={1.1} />
            <Pitch />
            <MovingTarget
              enabled={phase === "ready"}
              mode={moveMode}
              onPosition={(x, y) => {
                targetPosRef.current = { x, y };
              }}
            />
            <AimArrow
              enabled={phase === "ready"}
              mode={moveMode}
              onAngle={(a) => {
                arrowAngleRef.current = a;
              }}
              dirRef={dirRef}
            />
            <Ball flight={ballFlight} />
          </Canvas>

          {feedback && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-6 text-center font-display text-3xl ${
                feedback.startsWith("MAKE") ? "text-gold-400" : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
        {phase === "ready" && (
          <button type="button" className="btn-primary" onClick={onShoot}>
            Shoot
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="btn-primary" onClick={onExit}>
            Back to Skills ({hits}/{CHANCES} makes · {netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
        {phase !== "done" && (
          <button type="button" className="btn-secondary" onClick={onExit}>
            Quit ({netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
      </div>

      <SpaceToShoot enabled={phase === "ready"} onShoot={onShoot} />
    </div>
  );
}

function SpaceToShoot({ enabled, onShoot }: { enabled: boolean; onShoot: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!enabled) return;
      if (e.code === "Space") {
        e.preventDefault();
        onShoot();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, onShoot]);
  return null;
}

function Pitch() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 18]} />
        <meshStandardMaterial color="#1b5e20" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 3]}>
        <ringGeometry args={[1.1, 1.18, 48]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function MovingTarget({
  enabled,
  mode,
  onPosition,
}: {
  enabled: boolean;
  mode: MoveMode;
  onPosition: (x: number, y: number) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  const dir = useRef(1);

  useFrame((_, dt) => {
    if (!group.current) return;
    if (enabled) {
      t.current += dir.current * MOVE_SPEED * dt;
      if (t.current > MOVE_RANGE) {
        t.current = MOVE_RANGE;
        dir.current = -1;
      } else if (t.current < -MOVE_RANGE) {
        t.current = -MOVE_RANGE;
        dir.current = 1;
      }
    }

    const x = mode === "horizontal" ? t.current : 0;
    const y = mode === "vertical" ? 1.0 + t.current * 0.55 : 1.0;
    group.current.position.set(x, y, TARGET_Z);
    onPosition(x, y);
  });

  return (
    <group ref={group} position={[0, 1, TARGET_Z]}>
      {/* Outer ring */}
      <mesh castShadow>
        <torusGeometry args={[0.7, 0.08, 12, 32]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      {/* Mid ring */}
      <mesh>
        <torusGeometry args={[0.42, 0.07, 12, 32]} />
        <meshStandardMaterial color="#ef4444" />
      </mesh>
      {/* Bullseye */}
      <mesh>
        <circleGeometry args={[0.22, 32]} />
        <meshStandardMaterial color="#ffc107" emissive="#ffc107" emissiveIntensity={0.35} />
      </mesh>
      {/* Stand pole */}
      <mesh position={[0, -0.9, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 1.2, 10]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
    </group>
  );
}

/** Long gold arrow that sweeps — line it up with the moving target. */
function AimArrow({
  enabled,
  mode,
  onAngle,
  dirRef,
}: {
  enabled: boolean;
  mode: MoveMode;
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
    if (group.current) {
      if (mode === "horizontal") {
        group.current.rotation.set(0, angle.current, 0);
      } else {
        group.current.rotation.set(angle.current, 0, 0);
      }
    }
    onAngle(angle.current);
  });

  useEffect(() => {
    angle.current = 0;
    if (group.current) group.current.rotation.set(0, 0, 0);
  }, [mode]);

  return (
    <group ref={group} position={[0, 0.05, PLAYER_Z]}>
      <mesh position={[0, 0.08, -3.6]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 7.2, 12]} />
        <meshStandardMaterial color="#ffc107" emissive="#b8860b" emissiveIntensity={0.45} />
      </mesh>
      <mesh position={[0, 0.08, -7.35]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.22, 0.55, 12]} />
        <meshStandardMaterial color="#ffe082" emissive="#ffc107" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

/** Ball stays in the center of the circle. On shoot, it flies along the gold arrow. */
function Ball({
  flight,
}: {
  flight: { angle: number; mode: MoveMode; hit: boolean } | null;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);
  const angleRef = useRef(0);
  const modeRef = useRef<MoveMode>("horizontal");
  const activeRef = useRef(false);

  useFrame((_, dt) => {
    if (!mesh.current) return;

    // Idle: center of the white circle
    if (!flight) {
      tRef.current = 0;
      activeRef.current = false;
      mesh.current.position.set(0, 0.18, PLAYER_Z);
      return;
    }

    if (!activeRef.current) {
      activeRef.current = true;
      tRef.current = 0;
      angleRef.current = flight.angle;
      modeRef.current = flight.mode;
    }

    tRef.current = Math.min(1, tRef.current + dt * 1.75);
    const t = tRef.current;
    // Travel exactly along the frozen arrow direction from circle center
    const dist = Math.abs(PLAYER_Z - TARGET_Z) + 0.4;

    if (modeRef.current === "horizontal") {
      // Same world direction as the gold arrow (local -Z after yaw)
      const x = -Math.sin(angleRef.current) * dist * t;
      const z = PLAYER_Z - Math.cos(angleRef.current) * dist * t;
      const y = 0.18 + Math.sin(t * Math.PI) * 0.5;
      mesh.current.position.set(x, y, z);
    } else {
      const pitch = angleRef.current;
      const z = PLAYER_Z - Math.cos(pitch) * dist * t;
      const y = 0.18 + Math.sin(pitch) * dist * t;
      mesh.current.position.set(0, y, z);
    }
    mesh.current.rotation.x += dt * 10;
  });

  return (
    <SoccerBall ref={mesh} radius={0.2} position={[0, 0.18, PLAYER_Z]} />
  );
}
