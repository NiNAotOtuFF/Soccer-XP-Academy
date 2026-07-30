"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useGameStore } from "@/store/gameStore";
import { GlassCard } from "@/components/ui";
import { SoccerBall } from "@/components/skills/SoccerBall";

const CHANCES = 5;
const MAKE_XP = 50;
const MISS_XP = -10;
const SWEEP = 0.75;
const SWEEP_SPEED = 1.85;
const POWER_SWEEP_SPEED = 1.55;
const BALL_RADIUS = 0.2;
const GOAL_Z = -6.5;
const SPOT_Z = 4.2;
const GOAL_HALF_W = 4.2;
const GOAL_H = 3.4;
/** Elite keeper — huge reach across the big net; only extreme corners beat them */
const KEEPER_REACH = 3.35;

type Phase = "aim-dir" | "aim-height" | "aim-power" | "flying" | "done";

function shotRay(
  yaw: number,
  pitch: number,
  from: { x: number; z: number },
  power = 0.5
) {
  const dirX = Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const t = (GOAL_Z - from.z) / dirZ;
  const impactX = from.x + dirX * t;
  const impactY = 1.55 + pitch * 1.55 + power * 0.25;
  return { impactX, impactY, t, dirX, dirZ };
}

function inGoal(impactX: number, impactY: number, t: number): boolean {
  if (t <= 0) return false;
  if (Math.abs(impactX) > GOAL_HALF_W) return false;
  if (impactY < 0.12 || impactY > GOAL_H) return false;
  return true;
}

/** True if the ball is scored past the keeper */
function evaluatePenalty(
  yaw: number,
  pitch: number,
  power: number,
  from: { x: number; z: number }
): { scored: boolean; impactX: number; impactY: number } {
  const { impactX, impactY, t } = shotRay(yaw, pitch, from, power);
  if (!inGoal(impactX, impactY, t)) {
    return { scored: false, impactX, impactY };
  }
  // High power shrinks keeper coverage
  const reach = KEEPER_REACH * (1.12 - power * 0.38);
  const dist = Math.hypot(impactX, impactY - 1.6);
  const scored = dist > reach;
  return { scored, impactX, impactY };
}

export function PenaltyKicksGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("aim-dir");
  const [makes, setMakes] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [flight, setFlight] = useState<{
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null>(null);

  const phaseRef = useRef<Phase>("aim-dir");
  const finishedRef = useRef(false);
  const spotRef = useRef({ x: 0, z: SPOT_Z });
  const dirAngleRef = useRef(0);
  const heightAngleRef = useRef(0);
  const powerRef = useRef(0);
  const dirDirRef = useRef(1);
  const heightDirRef = useRef(-1);
  const powerDirRef = useRef(1);
  const dirMeterRef = useRef<HTMLDivElement>(null);
  const heightMeterRef = useRef<HTMLDivElement>(null);
  const powerMeterRef = useRef<HTMLDivElement>(null);
  const makesRef = useRef(0);
  const confirmRef = useRef<() => void>(() => undefined);

  const resetKick = useCallback(() => {
    spotRef.current = { x: 0, z: SPOT_Z };
    setFlight(null);
    dirAngleRef.current = 0;
    heightAngleRef.current = 0;
    powerRef.current = 0;
    dirDirRef.current = 1;
    heightDirRef.current = -1;
    powerDirRef.current = 1;
    phaseRef.current = "aim-dir";
    setPhase("aim-dir");
    setFeedback(null);
  }, []);

  useEffect(() => {
    resetKick();
  }, [resetKick]);

  const endKick = useCallback(() => {
    window.setTimeout(() => {
      setFlight(null);
      setFeedback(null);
      setAttempt((prev) => {
        const next = prev + 1;
        if (next >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("penalty-kicks", makesRef.current * 20, 0);
        } else {
          resetKick();
        }
        return next;
      });
    }, 1600);
  }, [recordSkillChallenge, resetKick]);

  const confirmAim = useCallback(() => {
    if (phaseRef.current === "aim-dir") {
      phaseRef.current = "aim-height";
      setPhase("aim-height");
      heightAngleRef.current = 0;
      setFeedback("Direction locked — now set HEIGHT");
      window.setTimeout(() => setFeedback(null), 800);
      return;
    }
    if (phaseRef.current === "aim-height") {
      phaseRef.current = "aim-power";
      setPhase("aim-power");
      powerRef.current = 0;
      setFeedback("Height locked — now set POWER");
      window.setTimeout(() => setFeedback(null), 800);
      return;
    }
    if (phaseRef.current !== "aim-power") return;

    const yaw = dirAngleRef.current;
    const pitch = heightAngleRef.current;
    const power = THREE.MathUtils.clamp(powerRef.current, 0.08, 1);
    const from = { ...spotRef.current };
    const { scored, impactX, impactY } = evaluatePenalty(yaw, pitch, power, from);

    phaseRef.current = "flying";
    setPhase("flying");
    setFlight({
      yaw,
      pitch,
      power,
      from: [from.x, from.z],
      impactX,
      impactY,
      saved: !scored && inGoal(impactX, impactY, 1),
    });

    if (scored) {
      makesRef.current += 1;
      setMakes(makesRef.current);
      addXp(MAKE_XP, "Penalty Kicks — MAKE!");
      setNetXp((n) => n + MAKE_XP);
      setFeedback(`MAKE! +${MAKE_XP} XP`);
    } else {
      setMisses((m) => m + 1);
      addXp(MISS_XP, "Penalty Kicks — Miss");
      setNetXp((n) => n + MISS_XP);
      const onTarget = inGoal(impactX, impactY, 1);
      setFeedback(onTarget ? `SAVED! ${MISS_XP} XP` : `MISS ${MISS_XP} XP`);
    }
    endKick();
  }, [addXp, endKick]);

  confirmRef.current = confirmAim;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        (phaseRef.current === "aim-dir" ||
          phaseRef.current === "aim-height" ||
          phaseRef.current === "aim-power")
      ) {
        e.preventDefault();
        confirmRef.current();
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Penalty Kicks</h2>
            <p className="text-xs text-white/50">
              Aim like dribble cones — huge net, elite keeper. Pick the corners.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="stat-pill">
              Kick {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">
              {phase === "aim-dir"
                ? "SET DIRECTION"
                : phase === "aim-height"
                  ? "SET HEIGHT"
                  : phase === "aim-power"
                    ? "SET POWER"
                    : phase.toUpperCase()}
            </span>
            <span className="stat-pill">Makes {makes}</span>
            <span className="stat-pill">Misses {misses}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div className="relative h-[460px] w-full bg-pitch-950">
          <Canvas
            camera={{ position: [0, 10, 10], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[6, 14, 4]} intensity={1.15} />
            <Pitch />
            <PenaltySpot />
            <Goal />
            <Goalkeeper
              flight={flight}
              recenter={
                phase === "aim-dir" || phase === "aim-height" || phase === "aim-power"
              }
            />
            <Ball flight={flight} spot={spotRef.current} />
            {(phase === "aim-dir" || phase === "aim-height") && (
              <AimArrows
                mode={phase === "aim-dir" ? "direction" : "height"}
                origin={spotRef.current}
                powerRef={powerRef}
                dirAngleRef={dirAngleRef}
                heightAngleRef={heightAngleRef}
                dirDirRef={dirDirRef}
                heightDirRef={heightDirRef}
                dirMeterRef={dirMeterRef}
                heightMeterRef={heightMeterRef}
              />
            )}
          </Canvas>

          {feedback && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-5 text-center font-display text-3xl ${
                feedback.includes("MAKE") || feedback.includes("locked")
                  ? "text-gold-400"
                  : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}

          {phase === "aim-dir" && (
            <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
              <p>
                Step 1 — lock the <span className="text-white">aim line</span> toward a{" "}
                <span className="text-gold-400">far corner</span> · Space to lock
              </p>
              <div className="mx-auto flex max-w-md justify-center">
                <Meter label="Direction" meterRef={dirMeterRef} />
              </div>
            </div>
          )}

          {phase === "aim-height" && (
            <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
              <p>
                Step 2 — aim line turns <span className="text-sky-300">blue</span> for height ·
                Space to lock
              </p>
              <div className="mx-auto flex max-w-md justify-center">
                <Meter label="Height" meterRef={heightMeterRef} />
              </div>
            </div>
          )}

          {phase === "aim-power" && (
            <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
              <p>
                Step 3 — set <span className="text-orange-300">power</span> · Space / Shoot to
                strike
              </p>
              <div className="mx-auto flex max-w-md justify-center">
                <PowerMeter
                  powerRef={powerRef}
                  powerDirRef={powerDirRef}
                  meterRef={powerMeterRef}
                />
              </div>
            </div>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
        {(phase === "aim-dir" || phase === "aim-height" || phase === "aim-power") && (
          <button type="button" className="btn-primary" onClick={confirmAim}>
            {phase === "aim-dir"
              ? "Lock Direction"
              : phase === "aim-height"
                ? "Lock Height"
                : "Shoot"}
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="btn-primary" onClick={onExit}>
            Back to Skills ({makes}/{CHANCES} makes · {netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
        {phase !== "done" && (
          <button type="button" className="btn-secondary" onClick={onExit}>
            Quit ({netXp >= 0 ? `+${netXp}` : netXp} XP)
          </button>
        )}
      </div>
    </div>
  );
}

function Meter({
  label,
  meterRef,
}: {
  label: string;
  meterRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="w-48">
      <div className="mb-1 text-[10px] uppercase tracking-wide text-white/40">{label}</div>
      <div className="relative h-2 overflow-hidden rounded-full bg-white/15">
        <div
          ref={meterRef}
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400"
          style={{ left: "50%" }}
        />
      </div>
    </div>
  );
}

function PowerMeter({
  powerRef,
  powerDirRef,
  meterRef,
}: {
  powerRef: React.MutableRefObject<number>;
  powerDirRef: React.MutableRefObject<number>;
  meterRef: React.RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      powerRef.current += powerDirRef.current * POWER_SWEEP_SPEED * dt;
      if (powerRef.current > 1) {
        powerRef.current = 1;
        powerDirRef.current = -1;
      } else if (powerRef.current < 0) {
        powerRef.current = 0;
        powerDirRef.current = 1;
      }
      if (meterRef.current) {
        meterRef.current.style.width = `${powerRef.current * 100}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [meterRef, powerDirRef, powerRef]);

  return (
    <div className="w-56">
      <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wide text-white/40">
        <span>Power</span>
        <span>Space to shoot</span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-white/15">
        <div
          ref={meterRef}
          className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-500 to-red-500"
          style={{ width: "0%" }}
        />
      </div>
    </div>
  );
}

function Pitch() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 20]} />
        <meshStandardMaterial color="#1b5e20" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, SPOT_Z]}>
        <ringGeometry args={[0.35, 0.42, 32]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
      </mesh>
    </group>
  );
}

function PenaltySpot() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, SPOT_Z]}>
      <circleGeometry args={[0.12, 20]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  );
}

function Goal() {
  const z = GOAL_Z;
  const postH = GOAL_H + 0.05;
  const postX = GOAL_HALF_W + 0.05;
  const barW = GOAL_HALF_W * 2 + 0.22;
  return (
    <group position={[0, 0, z]}>
      <mesh position={[-postX, postH / 2, 0]} castShadow>
        <boxGeometry args={[0.14, postH, 0.14]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      <mesh position={[postX, postH / 2, 0]} castShadow>
        <boxGeometry args={[0.14, postH, 0.14]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      <mesh position={[0, GOAL_H, 0]} castShadow>
        <boxGeometry args={[barW, 0.14, 0.14]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      {/* Bigger net back */}
      <mesh position={[0, GOAL_H / 2, -0.55]}>
        <planeGeometry args={[GOAL_HALF_W * 2, GOAL_H]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.14} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-GOAL_HALF_W, GOAL_H / 2, -0.28]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.55, GOAL_H]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[GOAL_HALF_W, GOAL_H / 2, -0.28]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.55, GOAL_H]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Goalkeeper({
  flight,
  recenter,
}: {
  flight: {
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null;
  recenter: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  const standX = useRef(0);
  const diveStartX = useRef(0);
  const flightId = useRef<typeof flight>(null);

  useFrame((_, dt) => {
    if (!group.current) return;
    if (flight) {
      if (flightId.current !== flight) {
        flightId.current = flight;
        t.current = 0;
        diveStartX.current = group.current.position.x;
      }
      // Dive, then stand back up where he landed
      t.current = Math.min(1, t.current + dt * 0.95);
      const u = t.current;
      const diveEnd = 0.52;
      const recoverStart = 0.58;

      const diveDir = Math.sign(flight.impactX || 1);
      const targetX = THREE.MathUtils.clamp(flight.impactX * 0.95, -3.4, 3.4);
      const tip = -diveDir;

      if (u < recoverStart) {
        const d = Math.min(1, u / diveEnd);
        const ease = d * d * (3 - 2 * d);
        const stretch = Math.sin(Math.min(1, d * 1.1) * Math.PI * 0.5);
        const settle = Math.pow(THREE.MathUtils.clamp((d - 0.25) / 0.75, 0, 1), 1.25);

        const diveX =
          THREE.MathUtils.lerp(diveStartX.current, targetX, stretch) +
          diveDir * settle * 1.15;
        group.current.position.x = diveX;
        standX.current = THREE.MathUtils.clamp(diveX, -3.4, 3.4);
        const peakY = Math.max(0.25, flight.impactY * 0.5 - 0.25);
        const arcY = peakY * Math.sin(Math.min(1, d * 1.05) * Math.PI);
        group.current.position.y = Math.max(0.16, arcY * (1 - settle * 0.82));
        group.current.position.z = GOAL_Z + 0.2;

        group.current.rotation.z = THREE.MathUtils.lerp(0, tip * (Math.PI / 2 - 0.1), ease);
        group.current.rotation.y = THREE.MathUtils.lerp(0, diveDir * 0.5, settle);
        group.current.rotation.x = THREE.MathUtils.lerp(0, diveDir * 0.12, settle);
      } else {
        const r = (u - recoverStart) / (1 - recoverStart);
        const ease = r * r * (3 - 2 * r);
        const blend = 0.12 + ease * 0.22;
        // Stand up at dive location
        group.current.position.x = THREE.MathUtils.lerp(
          group.current.position.x,
          standX.current,
          blend
        );
        group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, 0, blend);
        group.current.position.z = GOAL_Z + 0.2;
        group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, 0, blend);
        group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, 0, blend);
        group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, 0, blend);
      }
    } else {
      flightId.current = null;
      t.current = 0;
      // Next shot: walk back to center; otherwise stay upright at dive spot
      const targetX = recenter ? 0 : standX.current;
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, targetX, 5, dt);
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, 0, 8, dt);
      group.current.position.z = GOAL_Z + 0.2;
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, 0, 8, dt);
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, 0, 8, dt);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0, 8, dt);
      if (recenter) standX.current = group.current.position.x;
    }
  });

  return (
    <group ref={group} position={[0, 0, GOAL_Z + 0.2]}>
      {/* Legs */}
      <mesh position={[-0.12, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#1e3a5f" />
      </mesh>
      <mesh position={[0.12, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#1e3a5f" />
      </mesh>
      {/* Torso — keeper kit */}
      <mesh position={[0, 0.95, 0]} castShadow>
        <capsuleGeometry args={[0.22, 0.35, 4, 10]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      {/* Arms */}
      <mesh position={[-0.38, 1.05, 0]} rotation={[0, 0, 0.4]} castShadow>
        <capsuleGeometry args={[0.07, 0.32, 4, 8]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[0.38, 1.05, 0]} rotation={[0, 0, -0.4]} castShadow>
        <capsuleGeometry args={[0.07, 0.32, 4, 8]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.45, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#e8b896" />
      </mesh>
      {/* Gloves */}
      <mesh position={[-0.52, 0.95, 0.05]} castShadow>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0.52, 0.95, 0.05]} castShadow>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
    </group>
  );
}

function Ball({
  flight,
  spot,
}: {
  flight: {
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null;
  spot: { x: number; z: number };
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const tFly = useRef(0);
  const bounceDir = useRef({ x: 0, z: 1 });
  const bounceDist = useRef(2.2);
  const savePos = useRef({ x: 0, y: 0.5, z: GOAL_Z + 0.4 });
  const armed = useRef(false);

  useFrame((_, dt) => {
    if (!mesh.current) return;
    if (flight) {
      if (!armed.current) {
        armed.current = true;
        tFly.current = 0;
        const ang = Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
        bounceDir.current = { x: Math.cos(ang), z: Math.sin(ang) };
        bounceDist.current = 1.6 + Math.random() * 1.4;
        const from = { x: flight.from[0], z: flight.from[1] };
        const { dirX, dirZ } = shotRay(flight.yaw, flight.pitch, from, flight.power);
        const contactT = 0.88;
        const dist = Math.abs(from.z - GOAL_Z) + 1.2 + flight.power * 0.7;
        savePos.current = {
          x: from.x + dirX * dist * contactT,
          y: Math.max(0.35, flight.impactY * 0.85),
          z: from.z + dirZ * dist * contactT,
        };
      }

      const speed = 0.95 + flight.power * 0.55;
      tFly.current = Math.min(
        1,
        tFly.current + dt * (flight.saved ? speed * 0.9 : speed)
      );
      const t = tFly.current;
      const from = { x: flight.from[0], z: flight.from[1] };
      const { dirX, dirZ } = shotRay(flight.yaw, flight.pitch, from, flight.power);
      const dist = Math.abs(from.z - GOAL_Z) + 1.2 + flight.power * 0.7;

      if (flight.saved) {
        const hitAt = 0.72;
        if (t <= hitAt) {
          const u = t / hitAt;
          const x = from.x + dirX * dist * u * 0.88;
          const z = from.z + dirZ * dist * u * 0.88;
          const y =
            0.25 +
            (savePos.current.y - 0.25) * u +
            Math.sin(u * Math.PI) * 0.25;
          mesh.current.position.set(x, Math.max(0.2, y), z);
        } else {
          const b = (t - hitAt) / (1 - hitAt);
          const ease = 1 - Math.pow(1 - b, 2);
          const x = savePos.current.x + bounceDir.current.x * bounceDist.current * ease;
          const z = savePos.current.z + bounceDir.current.z * bounceDist.current * ease;
          const y = savePos.current.y * (1 - ease * 0.7) + Math.sin(b * Math.PI) * 0.45;
          mesh.current.position.set(x, Math.max(0.2, y), z);
        }
      } else {
        const x = from.x + dirX * dist * t;
        const z = from.z + dirZ * dist * t;
        const y =
          0.25 +
          (flight.impactY - 0.25) * t +
          Math.sin(t * Math.PI) * (0.28 + flight.power * 0.15);
        mesh.current.position.set(x, Math.max(0.2, y), z);
      }
      mesh.current.rotation.x += dt * (10 + flight.power * 6);
      return;
    }
    tFly.current = 0;
    armed.current = false;
    mesh.current.position.set(spot.x, 0.2, spot.z);
  });

  return (
    <SoccerBall ref={mesh} radius={BALL_RADIUS} position={[spot.x, 0.2, spot.z]} />
  );
}

function AimArrows({
  mode,
  origin,
  powerRef,
  dirAngleRef,
  heightAngleRef,
  dirDirRef,
  heightDirRef,
  dirMeterRef,
  heightMeterRef,
}: {
  mode: "direction" | "height";
  origin: { x: number; z: number };
  powerRef: React.MutableRefObject<number>;
  dirAngleRef: React.MutableRefObject<number>;
  heightAngleRef: React.MutableRefObject<number>;
  dirDirRef: React.MutableRefObject<number>;
  heightDirRef: React.MutableRefObject<number>;
  dirMeterRef: React.RefObject<HTMLDivElement | null>;
  heightMeterRef: React.RefObject<HTMLDivElement | null>;
}) {
  const aimLine = useRef<THREE.Mesh>(null);
  const aimMat = useRef<THREE.MeshBasicMaterial>(null);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    if (mode === "direction") {
      dirAngleRef.current += dirDirRef.current * SWEEP_SPEED * dt;
      if (dirAngleRef.current > SWEEP) {
        dirAngleRef.current = SWEEP;
        dirDirRef.current = -1;
      } else if (dirAngleRef.current < -SWEEP) {
        dirAngleRef.current = -SWEEP;
        dirDirRef.current = 1;
      }
    } else {
      heightAngleRef.current += heightDirRef.current * SWEEP_SPEED * 0.9 * dt;
      if (heightAngleRef.current > SWEEP) {
        heightAngleRef.current = SWEEP;
        heightDirRef.current = -1;
      } else if (heightAngleRef.current < -SWEEP) {
        heightAngleRef.current = -SWEEP;
        heightDirRef.current = 1;
      }
    }

    const yaw = dirAngleRef.current;
    const pitch = mode === "height" ? heightAngleRef.current : 0;
    const power = Math.max(0.25, powerRef.current || 0.45);

    if (aimLine.current) {
      const { impactX, impactY } = shotRay(yaw, pitch, origin, power);
      const y0 = 0.25;
      const y1 = Math.max(0.25, impactY);
      tmpDir.set(impactX - origin.x, y1 - y0, GOAL_Z - origin.z);
      const len = tmpDir.length();
      tmpDir.normalize();
      aimLine.current.position.set(
        (origin.x + impactX) / 2,
        (y0 + y1) / 2,
        (origin.z + GOAL_Z) / 2
      );
      aimLine.current.quaternion.setFromUnitVectors(up, tmpDir);
      aimLine.current.scale.set(1, Math.max(0.5, len), 1);
      aimLine.current.visible = true;
    }

    if (aimMat.current) {
      aimMat.current.color.set(mode === "height" ? "#38bdf8" : "#f8fafc");
    }

    if (mode === "direction" && dirMeterRef.current) {
      dirMeterRef.current.style.left = `${((dirAngleRef.current + SWEEP) / (SWEEP * 2)) * 100}%`;
    }
    if (mode === "height" && heightMeterRef.current) {
      heightMeterRef.current.style.left = `${((heightAngleRef.current + SWEEP) / (SWEEP * 2)) * 100}%`;
    }
  });

  return (
    <mesh ref={aimLine} visible={false}>
      <cylinderGeometry args={[0.04, 0.04, 1, 8]} />
      <meshBasicMaterial ref={aimMat} color="#f8fafc" transparent opacity={0.75} />
    </mesh>
  );
}
