"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
const SPOT_Z = 3.6;
const SPOT_X = 0;
const GOAL_HALF_W = 4.0;
const GOAL_H = 3.2;
/** Strong keeper — power helps beat him; weak shots get swallowed */
const KEEPER_REACH = 3.45;
const DROP_START_Y = 5.2;
const STRIKE_Y = 1.15;
const STRIKE_WINDOW = 0.38;
const GRAVITY = 6.8;

type Phase =
  | "drop"
  | "aim-dir"
  | "aim-height"
  | "aim-power"
  | "flying"
  | "result"
  | "done";

function shotRay(
  yaw: number,
  pitch: number,
  from: { x: number; z: number },
  power: number
) {
  const dirX = Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const t = (GOAL_Z - from.z) / dirZ;
  const impactX = from.x + dirX * t;
  // Stronger power lifts the strike a touch
  const impactY = 1.35 + pitch * 1.45 + power * 0.35;
  return { impactX, impactY, t, dirX, dirZ };
}

function inGoal(impactX: number, impactY: number, t: number): boolean {
  if (t <= 0) return false;
  if (Math.abs(impactX) > GOAL_HALF_W) return false;
  if (impactY < 0.12 || impactY > GOAL_H) return false;
  return true;
}

function evaluateVolley(
  yaw: number,
  pitch: number,
  power: number,
  from: { x: number; z: number }
): { scored: boolean; impactX: number; impactY: number; saved: boolean } {
  const { impactX, impactY, t } = shotRay(yaw, pitch, from, power);
  if (!inGoal(impactX, impactY, t)) {
    return { scored: false, impactX, impactY, saved: false };
  }
  // High power shrinks keeper coverage; low power makes him huge
  const reach = KEEPER_REACH * (1.18 - power * 0.42);
  const dist = Math.hypot(impactX, impactY - 1.55);
  const scored = dist > reach;
  return { scored, impactX, impactY, saved: !scored };
}

export function VolleyGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("drop");
  const [makes, setMakes] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);
  const [flight, setFlight] = useState<{
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    fromY: number;
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null>(null);
  const [kickAnim, setKickAnim] = useState(0);

  const phaseRef = useRef<Phase>("drop");
  const finishedRef = useRef(false);
  const makesRef = useRef(0);
  const dirAngleRef = useRef(0);
  const heightAngleRef = useRef(0);
  const powerRef = useRef(0);
  const dirDirRef = useRef(1);
  const heightDirRef = useRef(-1);
  const powerDirRef = useRef(1);
  const dirMeterRef = useRef<HTMLDivElement>(null);
  const heightMeterRef = useRef<HTMLDivElement>(null);
  const powerMeterRef = useRef<HTMLDivElement>(null);
  const ballYRef = useRef(DROP_START_Y);
  const strikeYRef = useRef(STRIKE_Y);
  const confirmRef = useRef<() => void>(() => undefined);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const resetKick = useCallback(() => {
    clearTimers();
    setFlight(null);
    setKickAnim(0);
    dirAngleRef.current = 0;
    heightAngleRef.current = 0;
    powerRef.current = 0;
    dirDirRef.current = 1;
    heightDirRef.current = -1;
    powerDirRef.current = 1;
    ballYRef.current = DROP_START_Y;
    strikeYRef.current = STRIKE_Y;
    setFeedback(null);
    phaseRef.current = "drop";
    setPhase("drop");
    setSeed((s) => s + 1);
  }, [clearTimers]);

  useEffect(() => {
    resetKick();
    return () => clearTimers();
  }, [resetKick, clearTimers]);

  const endAttempt = useCallback(() => {
    const id = window.setTimeout(() => {
      setFlight(null);
      setFeedback(null);
      setAttempt((prev) => {
        const next = prev + 1;
        if (next >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("volley", makesRef.current * 20, 0);
        } else {
          resetKick();
        }
        return next;
      });
    }, 1600);
    timersRef.current.push(id);
  }, [recordSkillChallenge, resetKick]);

  const onDroppedMiss = useCallback(() => {
    if (phaseRef.current !== "drop" || finishedRef.current) return;
    phaseRef.current = "result";
    setPhase("result");
    setMisses((m) => m + 1);
    addXp(MISS_XP, "Volley — Ball dropped");
    setNetXp((n) => n + MISS_XP);
    setFeedback(`DROPPED · ${MISS_XP} XP`);
    endAttempt();
  }, [addXp, endAttempt]);

  const confirmAim = useCallback(() => {
    if (finishedRef.current) return;

    if (phaseRef.current === "drop") {
      const y = ballYRef.current;
      if (Math.abs(y - STRIKE_Y) <= STRIKE_WINDOW) {
        strikeYRef.current = y;
        ballYRef.current = y;
        phaseRef.current = "aim-dir";
        setPhase("aim-dir");
        setFeedback("Volley locked — set DIRECTION");
        const id = window.setTimeout(() => setFeedback(null), 800);
        timersRef.current.push(id);
      } else {
        setFeedback(y > STRIKE_Y + STRIKE_WINDOW ? "Too early!" : "Too late!");
        const id = window.setTimeout(() => setFeedback(null), 500);
        timersRef.current.push(id);
      }
      return;
    }

    if (phaseRef.current === "aim-dir") {
      phaseRef.current = "aim-height";
      setPhase("aim-height");
      heightAngleRef.current = 0;
      setFeedback("Direction locked — set HEIGHT");
      const id = window.setTimeout(() => setFeedback(null), 800);
      timersRef.current.push(id);
      return;
    }

    if (phaseRef.current === "aim-height") {
      phaseRef.current = "aim-power";
      setPhase("aim-power");
      powerRef.current = 0;
      setFeedback("Height locked — set POWER");
      const id = window.setTimeout(() => setFeedback(null), 800);
      timersRef.current.push(id);
      return;
    }

    if (phaseRef.current !== "aim-power") return;

    const yaw = dirAngleRef.current;
    const pitch = heightAngleRef.current;
    const power = THREE.MathUtils.clamp(powerRef.current, 0.08, 1);
    const from = { x: SPOT_X, z: SPOT_Z };
    const result = evaluateVolley(yaw, pitch, power, from);

    setKickAnim((n) => n + 1);
    phaseRef.current = "flying";
    setPhase("flying");
    setFlight({
      yaw,
      pitch,
      power,
      from: [from.x, from.z],
      fromY: strikeYRef.current,
      impactX: result.impactX,
      impactY: result.impactY,
      saved: result.saved,
    });

    if (result.scored) {
      makesRef.current += 1;
      setMakes(makesRef.current);
      addXp(MAKE_XP, "Volley — MAKE!");
      setNetXp((n) => n + MAKE_XP);
      setFeedback(`VOLLEY! +${MAKE_XP} XP`);
    } else {
      setMisses((m) => m + 1);
      addXp(MISS_XP, "Volley — Miss");
      setNetXp((n) => n + MISS_XP);
      setFeedback(
        result.saved ? `SAVED! ${MISS_XP} XP` : `MISS ${MISS_XP} XP`
      );
    }
    endAttempt();
  }, [addXp, endAttempt]);

  confirmRef.current = confirmAim;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      confirmRef.current();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const spot = { x: SPOT_X, z: SPOT_Z };

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Volley Challenge</h2>
            <p className="text-xs text-white/50">
              Time the drop, then aim direction, height, and power — beat a strong keeper.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="stat-pill">
              {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">
              {phase === "aim-dir"
                ? "DIRECTION"
                : phase === "aim-height"
                  ? "HEIGHT"
                  : phase === "aim-power"
                    ? "POWER"
                    : phase === "drop"
                      ? "DROP"
                      : phase.toUpperCase()}
            </span>
            <span className="stat-pill">Makes {makes}</span>
            <span className="stat-pill">Misses {misses}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div className="relative h-[480px] w-full bg-pitch-950">
          <Canvas
            camera={{ position: [0, 9, 11], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[6, 14, 4]} intensity={1.2} />
            <Pitch />
            <Goal />
            <Goalkeeper
              flight={flight}
              recenter={phase === "drop" || phase === "aim-dir" || phase === "aim-height" || phase === "aim-power"}
            />
            <Striker kickAnim={kickAnim} yawRef={dirAngleRef} />
            <VolleyBall
              key={seed}
              phase={phase}
              flight={flight}
              spot={spot}
              ballYRef={ballYRef}
              strikeYRef={strikeYRef}
              onDroppedMiss={onDroppedMiss}
            />
            {(phase === "aim-dir" || phase === "aim-height") && (
              <AimArrows
                mode={phase === "aim-dir" ? "direction" : "height"}
                origin={spot}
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

          {phase === "drop" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 px-6">
              <p className="mb-2 text-center text-sm text-white/70">
                Press <span className="text-gold-400">Space</span> in the strike window
              </p>
              <StrikeWindowMeter ballYRef={ballYRef} />
            </div>
          )}

          {phase === "aim-dir" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 px-6">
              <AimMeter label="Direction" meterRef={dirMeterRef} />
            </div>
          )}
          {phase === "aim-height" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 px-6">
              <AimMeter label="Height" meterRef={heightMeterRef} cool />
            </div>
          )}
          {phase === "aim-power" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 px-6">
              <PowerMeter
                powerRef={powerRef}
                powerDirRef={powerDirRef}
                meterRef={powerMeterRef}
              />
            </div>
          )}

          {feedback && (
            <p
              className={`pointer-events-none absolute inset-x-0 top-1/3 z-20 text-center font-display text-4xl ${
                feedback.includes("VOLLEY") || feedback.includes("MAKE")
                  ? "text-gold-400"
                  : "text-red-400"
              }`}
            >
              {feedback}
            </p>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
        {(phase === "drop" ||
          phase === "aim-dir" ||
          phase === "aim-height" ||
          phase === "aim-power") && (
          <button type="button" className="btn-primary" onClick={confirmAim}>
            {phase === "drop"
              ? "Strike Volley"
              : phase === "aim-dir"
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

function AimMeter({
  label,
  meterRef,
  cool,
}: {
  label: string;
  meterRef: React.RefObject<HTMLDivElement | null>;
  cool?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-wide text-white/40">{label}</div>
      <div className="relative h-3 overflow-hidden rounded-full bg-white/15">
        <div
          ref={meterRef}
          className={`absolute top-0 h-full w-1 -translate-x-1/2 ${
            cool ? "bg-sky-400" : "bg-gold-400"
          }`}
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
    <div>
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

function StrikeWindowMeter({
  ballYRef,
}: {
  ballYRef: React.MutableRefObject<number>;
}) {
  const fill = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (fill.current) {
        const y = ballYRef.current;
        const t = THREE.MathUtils.clamp(1 - (y - 0.2) / (DROP_START_Y - 0.2), 0, 1);
        fill.current.style.top = `${t * 100}%`;
        const inWindow = Math.abs(y - STRIKE_Y) <= STRIKE_WINDOW;
        fill.current.style.background = inWindow ? "#fbbf24" : "#f8fafc";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ballYRef]);

  const windowTop =
    (1 - (STRIKE_Y + STRIKE_WINDOW - 0.2) / (DROP_START_Y - 0.2)) * 100;
  const windowH = ((STRIKE_WINDOW * 2) / (DROP_START_Y - 0.2)) * 100;

  return (
    <div className="mx-auto flex h-28 w-10 justify-center">
      <div className="relative h-full w-3 overflow-hidden rounded-full bg-white/15">
        <div
          className="absolute left-0 w-full bg-emerald-400/35"
          style={{ top: `${windowTop}%`, height: `${windowH}%` }}
        />
        <div
          ref={fill}
          className="absolute left-0 h-1.5 w-full -translate-y-1/2 rounded-full bg-white"
          style={{ top: "0%" }}
        />
      </div>
    </div>
  );
}

function Pitch() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
      <planeGeometry args={[28, 24]} />
      <meshStandardMaterial color="#1b5e20" />
    </mesh>
  );
}

function Goal() {
  const postX = GOAL_HALF_W + 0.05;
  const postH = GOAL_H + 0.05;
  const barW = GOAL_HALF_W * 2 + 0.22;
  return (
    <group position={[0, 0, GOAL_Z]}>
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
      <mesh position={[0, GOAL_H / 2, -0.45]}>
        <planeGeometry args={[GOAL_HALF_W * 2, GOAL_H]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.14} side={THREE.DoubleSide} />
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
  const maxX = GOAL_HALF_W - 0.5;

  useFrame((_, dt) => {
    if (!group.current) return;
    if (flight) {
      if (flightId.current !== flight) {
        flightId.current = flight;
        t.current = 0;
        diveStartX.current = group.current.position.x;
      }
      t.current = Math.min(1, t.current + dt * 1.0);
      const u = t.current;
      const diveEnd = 0.5;
      const recoverStart = 0.56;
      const diveDir = Math.sign(flight.impactX || 1);
      const targetX = THREE.MathUtils.clamp(flight.impactX * 0.98, -maxX, maxX);
      const tip = -diveDir;

      if (u < recoverStart) {
        const d = Math.min(1, u / diveEnd);
        const ease = d * d * (3 - 2 * d);
        const stretch = Math.sin(Math.min(1, d * 1.15) * Math.PI * 0.5);
        const settle = Math.pow(THREE.MathUtils.clamp((d - 0.2) / 0.8, 0, 1), 1.2);
        const diveX =
          THREE.MathUtils.lerp(diveStartX.current, targetX, stretch) +
          diveDir * settle * 1.05;
        group.current.position.x = diveX;
        standX.current = THREE.MathUtils.clamp(diveX, -maxX, maxX);
        const peakY = Math.max(0.3, flight.impactY * 0.55 - 0.2);
        const arcY = peakY * Math.sin(Math.min(1, d * 1.05) * Math.PI);
        group.current.position.y = Math.max(0.14, arcY * (1 - settle * 0.8));
        group.current.position.z = GOAL_Z + 0.22;
        group.current.rotation.z = THREE.MathUtils.lerp(0, tip * (Math.PI / 2 - 0.12), ease);
        group.current.rotation.y = THREE.MathUtils.lerp(0, diveDir * 0.45, settle);
        group.current.rotation.x = THREE.MathUtils.lerp(0, diveDir * 0.1, settle);
      } else {
        const r = (u - recoverStart) / (1 - recoverStart);
        const ease = r * r * (3 - 2 * r);
        const blend = 0.12 + ease * 0.22;
        group.current.position.x = THREE.MathUtils.lerp(
          group.current.position.x,
          standX.current,
          blend
        );
        group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, 0, blend);
        group.current.position.z = GOAL_Z + 0.22;
        group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, 0, blend);
        group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, 0, blend);
        group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, 0, blend);
      }
    } else {
      flightId.current = null;
      t.current = 0;
      const targetX = recenter ? 0 : standX.current;
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, targetX, 5, dt);
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, 0, 8, dt);
      group.current.position.z = GOAL_Z + 0.22;
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, 0, 8, dt);
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, 0, 8, dt);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0, 8, dt);
      if (recenter) standX.current = group.current.position.x;
    }
  });

  return (
    <group ref={group} position={[0, 0, GOAL_Z + 0.22]}>
      <mesh position={[-0.12, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#1e3a5f" />
      </mesh>
      <mesh position={[0.12, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#1e3a5f" />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <capsuleGeometry args={[0.22, 0.35, 4, 10]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[-0.38, 1.05, 0]} rotation={[0, 0, 0.4]} castShadow>
        <capsuleGeometry args={[0.07, 0.32, 4, 8]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[0.38, 1.05, 0]} rotation={[0, 0, -0.4]} castShadow>
        <capsuleGeometry args={[0.07, 0.32, 4, 8]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#e8b896" />
      </mesh>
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

const Striker = forwardRef<
  THREE.Group,
  { kickAnim: number; yawRef: React.MutableRefObject<number> }
>(function Striker({ kickAnim, yawRef }, _ref) {
  const group = useRef<THREE.Group>(null);
  const kickT = useRef(1);
  const lastKick = useRef(0);
  const plantLeg = useRef<THREE.Mesh>(null);
  const swingLeg = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    if (kickAnim !== lastKick.current) {
      lastKick.current = kickAnim;
      kickT.current = 0;
    }
    kickT.current = Math.min(1, kickT.current + dt * 3.2);
    const k = kickT.current;
    const swing = k < 0.45 ? (k / 0.45) * 1.15 : Math.max(0, 1.15 - ((k - 0.45) / 0.55) * 1.15);

    if (group.current) {
      group.current.rotation.y = yawRef.current * 0.65;
    }
    if (swingLeg.current) {
      swingLeg.current.rotation.x = -swing;
    }
    if (plantLeg.current) {
      plantLeg.current.rotation.x = swing * 0.15;
    }
  });

  const kit = "#1d4ed8";
  const skin = "#e8b896";

  return (
    <group ref={group} position={[SPOT_X - 0.55, 0, SPOT_Z + 0.15]}>
      <mesh ref={plantLeg} position={[-0.12, 0.38, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh ref={swingLeg} position={[0.14, 0.38, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <capsuleGeometry args={[0.22, 0.38, 4, 10]} />
        <meshStandardMaterial color={kit} />
      </mesh>
      <mesh position={[-0.34, 1.0, 0]} rotation={[0, 0, 0.35]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color={kit} />
      </mesh>
      <mesh position={[0.34, 1.0, 0]} rotation={[0, 0, -0.35]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color={kit} />
      </mesh>
      <mesh position={[0, 1.42, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <mesh position={[-0.12, 0.08, 0.06]} castShadow>
        <boxGeometry args={[0.16, 0.1, 0.28]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0.14, 0.08, 0.06]} castShadow>
        <boxGeometry args={[0.16, 0.1, 0.28]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
    </group>
  );
});

function VolleyBall({
  phase,
  flight,
  spot,
  ballYRef,
  strikeYRef,
  onDroppedMiss,
}: {
  phase: Phase;
  flight: {
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    fromY: number;
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null;
  spot: { x: number; z: number };
  ballYRef: React.MutableRefObject<number>;
  strikeYRef: React.MutableRefObject<number>;
  onDroppedMiss: () => void;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const vy = useRef(0);
  const tFly = useRef(0);
  const armed = useRef(false);
  const dropped = useRef(false);
  const bounceDir = useRef({ x: 0, z: 1 });
  const bounceDist = useRef(2);
  const savePos = useRef({ x: 0, y: 0.5, z: GOAL_Z + 0.4 });

  useFrame((_, dt) => {
    if (!mesh.current) return;

    if (flight) {
      if (!armed.current) {
        armed.current = true;
        tFly.current = 0;
        const ang = Math.PI * 0.5 + (Math.random() - 0.5) * 1.3;
        bounceDir.current = { x: Math.cos(ang), z: Math.sin(ang) };
        bounceDist.current = 1.5 + Math.random() * 1.2;
        const from = { x: flight.from[0], z: flight.from[1] };
        const { dirX, dirZ } = shotRay(flight.yaw, flight.pitch, from, flight.power);
        const contactT = 0.86;
        const dist = Math.abs(from.z - GOAL_Z) + 1.2 + flight.power * 0.8;
        savePos.current = {
          x: from.x + dirX * dist * contactT,
          y: Math.max(0.35, flight.impactY * 0.82),
          z: from.z + dirZ * dist * contactT,
        };
      }

      const speed = 0.95 + flight.power * 0.55;
      tFly.current = Math.min(1, tFly.current + dt * (flight.saved ? speed * 0.9 : speed));
      const t = tFly.current;
      const from = { x: flight.from[0], z: flight.from[1] };
      const { dirX, dirZ } = shotRay(flight.yaw, flight.pitch, from, flight.power);
      const dist = Math.abs(from.z - GOAL_Z) + 1.2 + flight.power * 0.8;

      if (flight.saved) {
        const hitAt = 0.7;
        if (t <= hitAt) {
          const u = t / hitAt;
          const x = from.x + dirX * dist * u * 0.86;
          const z = from.z + dirZ * dist * u * 0.86;
          const y =
            flight.fromY +
            (savePos.current.y - flight.fromY) * u +
            Math.sin(u * Math.PI) * 0.2;
          mesh.current.position.set(x, Math.max(0.2, y), z);
        } else {
          const b = (t - hitAt) / (1 - hitAt);
          const ease = 1 - Math.pow(1 - b, 2);
          const x = savePos.current.x + bounceDir.current.x * bounceDist.current * ease;
          const z = savePos.current.z + bounceDir.current.z * bounceDist.current * ease;
          const y = savePos.current.y * (1 - ease * 0.7) + Math.sin(b * Math.PI) * 0.4;
          mesh.current.position.set(x, Math.max(0.2, y), z);
        }
      } else {
        const x = from.x + dirX * dist * t;
        const z = from.z + dirZ * dist * t;
        const y =
          flight.fromY +
          (flight.impactY - flight.fromY) * t +
          Math.sin(t * Math.PI) * (0.25 + flight.power * 0.2);
        mesh.current.position.set(x, Math.max(0.2, y), z);
      }
      mesh.current.rotation.x += dt * (10 + flight.power * 8);
      return;
    }

    armed.current = false;
    tFly.current = 0;

    if (phase === "drop") {
      vy.current += GRAVITY * dt;
      ballYRef.current -= vy.current * dt;
      if (ballYRef.current <= BALL_RADIUS + 0.02) {
        ballYRef.current = BALL_RADIUS;
        if (!dropped.current) {
          dropped.current = true;
          onDroppedMiss();
        }
      }
      mesh.current.position.set(spot.x, ballYRef.current, spot.z);
      mesh.current.rotation.x += dt * 4;
      return;
    }

    dropped.current = false;
    vy.current = 0;
    // Hover at locked strike height while aiming
    const y =
      phase === "aim-dir" || phase === "aim-height" || phase === "aim-power"
        ? strikeYRef.current
        : ballYRef.current;
    mesh.current.position.set(spot.x, y, spot.z);
  });

  return (
    <SoccerBall
      ref={mesh}
      radius={BALL_RADIUS}
      position={[spot.x, DROP_START_Y, spot.z]}
    />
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
      const y0 = STRIKE_Y;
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
