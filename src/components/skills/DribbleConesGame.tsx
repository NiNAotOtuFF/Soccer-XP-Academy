"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useGameStore } from "@/store/gameStore";
import { GlassCard } from "@/components/ui";
import { SoccerBall } from "@/components/skills/SoccerBall";

const CHANCES = 5;
const DRIBBLE_XP = 20;
const GOAL_XP = 30;
const MISS_XP = -10;
const SWEEP = 0.75;
const SWEEP_SPEED = 1.85;
const POWER_SWEEP_SPEED = 1.55;
const PLAYER_SPEED = 4.0;
const CONE_RADIUS = 0.36;
const BALL_RADIUS = 0.2;
/** Must pass within this X distance of a cone to count it */
const CONE_GATE = 0.62;
const GOAL_Z = -6.5;

type Phase = "dribble" | "aim-dir" | "aim-height" | "aim-power" | "flying" | "done";

type Layout = {
  label: string;
  start: [number, number];
  cones: [number, number][];
  laneMinX: number;
  laneMaxX: number;
  openQuarter: "tl" | "tr" | "bl" | "br";
};

const LAYOUTS: Layout[] = [
  {
    label: "Left",
    start: [-2.2, 5.2],
    cones: [
      [-2.2, 3.6],
      [-1.55, 2.0],
      [-2.25, 0.5],
      [-1.6, -1.0],
      [-2.15, -2.5],
    ],
    laneMinX: -2.85,
    laneMaxX: -1.15,
    openQuarter: "tr",
  },
  {
    label: "Middle",
    start: [0, 5.2],
    cones: [
      [0.55, 3.6],
      [-0.55, 2.0],
      [0.55, 0.5],
      [-0.55, -1.0],
      [0, -2.5],
    ],
    laneMinX: -1.15,
    laneMaxX: 1.15,
    openQuarter: "bl",
  },
  {
    label: "Right",
    start: [2.2, 5.2],
    cones: [
      [2.2, 3.6],
      [1.55, 2.0],
      [2.25, 0.5],
      [1.6, -1.0],
      [2.15, -2.5],
    ],
    laneMinX: 1.15,
    laneMaxX: 2.85,
    openQuarter: "tl",
  },
  {
    label: "Far 1",
    start: [0, 7.0],
    cones: [
      [-0.55, 5.2],
      [0.55, 3.6],
      [-0.55, 2.0],
      [0.55, 0.5],
      [-0.4, -1.0],
      [0.4, -2.7],
    ],
    laneMinX: -1.2,
    laneMaxX: 1.2,
    openQuarter: "br",
  },
  {
    label: "Far 2",
    start: [-0.3, 7.0],
    cones: [
      [0.5, 5.2],
      [-0.55, 3.6],
      [0.55, 2.0],
      [-0.45, 0.5],
      [0.45, -1.1],
      [0, -2.8],
    ],
    laneMinX: -1.2,
    laneMaxX: 1.2,
    openQuarter: "tl",
  },
];

/** Shared ray math — ball flight and goal check use the same direction */
function shotRay(yaw: number, pitch: number, from: { x: number; z: number }) {
  const dirX = Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const t = (GOAL_Z - from.z) / dirZ;
  const impactX = from.x + dirX * t;
  // pitch: -SWEEP low, +SWEEP high → goal height ~0.25..2.0
  const impactY = 1.05 + pitch * 1.15;
  return { impactX, impactY, t, dirX, dirZ };
}

type ShotResult = "goal" | "wood" | "wide";

function evaluateShot(
  yaw: number,
  pitch: number,
  from: { x: number; z: number },
  openQuarter: Layout["openQuarter"]
): ShotResult {
  const { impactX, impactY, t } = shotRay(yaw, pitch, from);
  if (t <= 0) return "wide";

  const goalHalfW = 2.0;
  const goalH = 2.05;
  if (Math.abs(impactX) > goalHalfW) return "wide";
  if (impactY < 0.12 || impactY > goalH) return "wide";

  const left = impactX < 0;
  const top = impactY >= goalH * 0.5;
  const quarter: Layout["openQuarter"] =
    top && left ? "tl" : top && !left ? "tr" : !top && left ? "bl" : "br";

  return quarter === openQuarter ? "goal" : "wood";
}

export function DribbleConesGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("dribble");
  const [hits, setHits] = useState(0);
  const [goals, setGoals] = useState(0);
  const [coneHits, setConeHits] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [keys, setKeys] = useState({ up: false, down: false, left: false, right: false });
  const [passedCount, setPassedCount] = useState(0);
  const [flight, setFlight] = useState<{
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    bounce: boolean;
  } | null>(null);

  const layout = LAYOUTS[attempt] ?? LAYOUTS[0];
  const phaseRef = useRef<Phase>("dribble");
  const finishedRef = useRef(false);
  const playerRef = useRef({ x: layout.start[0], z: layout.start[1] });
  const passedCountRef = useRef(0);
  const dirAngleRef = useRef(0);
  const heightAngleRef = useRef(0);
  const powerRef = useRef(0);
  const dirDirRef = useRef(1);
  const heightDirRef = useRef(-1);
  const powerDirRef = useRef(1);
  const dirMeterRef = useRef<HTMLDivElement>(null);
  const heightMeterRef = useRef<HTMLDivElement>(null);
  const powerMeterRef = useRef<HTMLDivElement>(null);
  const goalsRef = useRef(0);
  const confirmRef = useRef<() => void>(() => undefined);

  const resetAttempt = useCallback((index: number) => {
    const L = LAYOUTS[index];
    playerRef.current = { x: L.start[0], z: L.start[1] };
    passedCountRef.current = 0;
    setPassedCount(0);
    setFlight(null);
    dirAngleRef.current = 0;
    heightAngleRef.current = 0;
    powerRef.current = 0;
    powerDirRef.current = 1;
    phaseRef.current = "dribble";
    setPhase("dribble");
    setFeedback(null);
  }, []);

  useEffect(() => {
    resetAttempt(0);
  }, [resetAttempt]);

  const endAttemptAfterShot = useCallback((hitWood: boolean) => {
    window.setTimeout(() => {
      setFlight(null);
      setFeedback(null);
      setAttempt((prev) => {
        const next = prev + 1;
        if (next >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("dribble-cones", goalsRef.current * 25 + 10, 0);
        } else {
          resetAttempt(next);
        }
        return next;
      });
    }, hitWood ? 1700 : 1100);
  }, [recordSkillChallenge, resetAttempt]);

  const onConeHit = useCallback(() => {
    if (phaseRef.current !== "dribble") return;
    phaseRef.current = "flying";
    setPhase("flying");
    setConeHits((c) => c + 1);
    addXp(MISS_XP, "Dribble Cones — Hit a cone");
    setNetXp((n) => n + MISS_XP);
    setFeedback(`CONE! ${MISS_XP} XP`);
    window.setTimeout(() => {
      setFeedback(null);
      setAttempt((prev) => {
        const next = prev + 1;
        if (next >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("dribble-cones", goalsRef.current * 25, 0);
        } else {
          resetAttempt(next);
        }
        return next;
      });
    }, 900);
  }, [addXp, recordSkillChallenge, resetAttempt]);

  const onDribbleComplete = useCallback(() => {
    if (phaseRef.current !== "dribble") return;
    phaseRef.current = "aim-dir";
    setPhase("aim-dir");
    dirAngleRef.current = 0;
    heightAngleRef.current = 0;
    addXp(DRIBBLE_XP, "Dribble Cones — Cleared cones");
    setNetXp((n) => n + DRIBBLE_XP);
    setHits((h) => h + 1);
    setFeedback(`DRIBBLE CLEAR! +${DRIBBLE_XP} XP`);
    window.setTimeout(() => setFeedback(null), 700);
  }, [addXp]);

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
    const result = evaluateShot(yaw, pitch, playerRef.current, layout.openQuarter);
    phaseRef.current = "flying";
    setPhase("flying");
    setFlight({
      yaw,
      pitch,
      power,
      from: [playerRef.current.x, playerRef.current.z],
      bounce: result === "wood",
    });

    if (result === "goal") {
      goalsRef.current += 1;
      setGoals(goalsRef.current);
      addXp(GOAL_XP, "Dribble Cones — Goal!");
      setNetXp((n) => n + GOAL_XP);
      setFeedback(`GOAL! +${GOAL_XP} XP`);
    } else if (result === "wood") {
      addXp(MISS_XP, "Dribble Cones — Hit wood");
      setNetXp((n) => n + MISS_XP);
      setFeedback(`WOOD! ${MISS_XP} XP`);
    } else {
      addXp(MISS_XP, "Dribble Cones — Missed shot");
      setNetXp((n) => n + MISS_XP);
      setFeedback(`MISS ${MISS_XP} XP`);
    }
    endAttemptAfterShot(result === "wood");
  }, [addXp, endAttemptAfterShot, layout.openQuarter]);

  confirmRef.current = confirmAim;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (["ArrowUp", "KeyW"].includes(e.code)) setKeys((k) => ({ ...k, up: true }));
      if (["ArrowDown", "KeyS"].includes(e.code)) setKeys((k) => ({ ...k, down: true }));
      if (["ArrowLeft", "KeyA"].includes(e.code)) setKeys((k) => ({ ...k, left: true }));
      if (["ArrowRight", "KeyD"].includes(e.code)) setKeys((k) => ({ ...k, right: true }));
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
    const up = (e: KeyboardEvent) => {
      if (["ArrowUp", "KeyW"].includes(e.code)) setKeys((k) => ({ ...k, up: false }));
      if (["ArrowDown", "KeyS"].includes(e.code)) setKeys((k) => ({ ...k, down: false }));
      if (["ArrowLeft", "KeyA"].includes(e.code)) setKeys((k) => ({ ...k, left: false }));
      if (["ArrowRight", "KeyD"].includes(e.code)) setKeys((k) => ({ ...k, right: false }));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const keysRef = useRef(keys);
  keysRef.current = keys;

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Dribble Cones</h2>
            <p className="text-xs text-white/50">
              Stay in the lane, weave through each cone gate, then aim with the arrows.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="stat-pill">
              {Math.min(attempt + 1, CHANCES)}/{CHANCES} · {layout.label}
            </span>
            <span className="stat-pill">
              {phase === "dribble"
                ? `Cones ${passedCount}/${layout.cones.length}`
                : phase === "aim-dir"
                  ? "SET DIRECTION"
                  : phase === "aim-height"
                    ? "SET HEIGHT"
                    : phase === "aim-power"
                      ? "SET POWER"
                      : phase.toUpperCase()}
            </span>
            <span className="stat-pill">Clears {hits}</span>
            <span className="stat-pill">Goals {goals}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div className="relative h-[460px] w-full bg-pitch-950">
          <Canvas
            camera={{ position: [0, 12, 11], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[6, 14, 4]} intensity={1.15} />
            <Pitch />
            <LaneWalls minX={layout.laneMinX} maxX={layout.laneMaxX} />
            <Goal openQuarter={layout.openQuarter} />
            <Cones positions={layout.cones} />
            <PlayerBall
              phase={phase}
              keysRef={keysRef}
              playerRef={playerRef}
              cones={layout.cones}
              laneMinX={layout.laneMinX}
              laneMaxX={layout.laneMaxX}
              passedCountRef={passedCountRef}
              onPassed={(n) => setPassedCount(n)}
              onConeHit={onConeHit}
              onDribbleComplete={onDribbleComplete}
              flight={flight}
            />
            {(phase === "aim-dir" || phase === "aim-height") && (
              <AimArrows
                mode={phase === "aim-dir" ? "direction" : "height"}
                origin={playerRef.current}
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
                feedback.includes("GOAL") ||
                feedback.includes("CLEAR") ||
                feedback.includes("locked")
                  ? "text-gold-400"
                  : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}

          {phase === "dribble" && (
            <div className="pointer-events-none absolute bottom-4 left-0 right-0 text-center text-sm text-white/70">
              Weave through each cone (stay between the white lane walls). Don&apos;t touch cones.
            </div>
          )}

          {phase === "aim-dir" && (
            <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
              <p>
                Step 1 — watch the <span className="text-gold-400">aim line</span> and lock when
                it points at the open goal
              </p>
              <div className="mx-auto flex max-w-md justify-center">
                <Meter label="Direction (follows arrow)" meterRef={dirMeterRef} />
              </div>
            </div>
          )}

          {phase === "aim-height" && (
            <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
              <p>
                Step 2 — the same aim line turns <span className="text-sky-300">blue</span> for
                height · open:{" "}
                <span className="text-gold-400">{layout.openQuarter.toUpperCase()}</span>
              </p>
              <div className="mx-auto flex max-w-md justify-center">
                <Meter label="Height (follows arrow)" meterRef={heightMeterRef} />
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
            Back to Skills (Goals {goals} · Cones hit {coneHits} ·{" "}
            {netXp >= 0 ? `+${netXp}` : netXp} XP)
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
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[16, 20]} />
      <meshStandardMaterial color="#1b5e20" />
    </mesh>
  );
}

function LaneWalls({ minX, maxX }: { minX: number; maxX: number }) {
  const z0 = -4;
  const z1 = 7.5;
  const midZ = (z0 + z1) / 2;
  const len = z1 - z0;
  return (
    <group>
      <mesh position={[minX, 0.45, midZ]}>
        <boxGeometry args={[0.12, 0.9, len]} />
        <meshStandardMaterial color="#e5e7eb" transparent opacity={0.85} />
      </mesh>
      <mesh position={[maxX, 0.45, midZ]}>
        <boxGeometry args={[0.12, 0.9, len]} />
        <meshStandardMaterial color="#e5e7eb" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

function Goal({ openQuarter }: { openQuarter: Layout["openQuarter"] }) {
  const z = GOAL_Z;
  const posts = useMemo(
    () => (
      <group position={[0, 0, z]}>
        <mesh position={[-2.05, 1.05, 0]} castShadow>
          <boxGeometry args={[0.12, 2.1, 0.12]} />
          <meshStandardMaterial color="#f5f5f5" />
        </mesh>
        <mesh position={[2.05, 1.05, 0]} castShadow>
          <boxGeometry args={[0.12, 2.1, 0.12]} />
          <meshStandardMaterial color="#f5f5f5" />
        </mesh>
        <mesh position={[0, 2.1, 0]} castShadow>
          <boxGeometry args={[4.22, 0.12, 0.12]} />
          <meshStandardMaterial color="#f5f5f5" />
        </mesh>
      </group>
    ),
    []
  );

  const blocks: { key: Layout["openQuarter"]; x: number; y: number }[] = [
    { key: "tl", x: -1.0, y: 1.55 },
    { key: "tr", x: 1.0, y: 1.55 },
    { key: "bl", x: -1.0, y: 0.55 },
    { key: "br", x: 1.0, y: 0.55 },
  ];

  return (
    <group>
      {posts}
      {blocks
        .filter((b) => b.key !== openQuarter)
        .map((b) => (
          <mesh key={b.key} position={[b.x, b.y, z + 0.05]} castShadow>
            <boxGeometry args={[1.95, 0.95, 0.18]} />
            <meshStandardMaterial color="#8B5A2B" />
          </mesh>
        ))}
      {blocks
        .filter((b) => b.key === openQuarter)
        .map((b) => (
          <mesh key={`open-${b.key}`} position={[b.x, b.y, z + 0.02]}>
            <planeGeometry args={[1.9, 0.9]} />
            <meshBasicMaterial color="#ffc107" transparent opacity={0.28} />
          </mesh>
        ))}
    </group>
  );
}

function Cones({ positions }: { positions: [number, number][] }) {
  return (
    <group>
      {positions.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <coneGeometry args={[0.32, 0.7, 12]} />
            <meshStandardMaterial color="#f97316" />
          </mesh>
          {/* Gate markers — must pass between these near the cone */}
          <mesh position={[-CONE_GATE, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.08, 0.14, 16]} />
            <meshBasicMaterial color="#94a3b8" />
          </mesh>
          <mesh position={[CONE_GATE, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.08, 0.14, 16]} />
            <meshBasicMaterial color="#94a3b8" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function PlayerBall({
  phase,
  keysRef,
  playerRef,
  cones,
  laneMinX,
  laneMaxX,
  passedCountRef,
  onPassed,
  onConeHit,
  onDribbleComplete,
  flight,
}: {
  phase: Phase;
  keysRef: React.MutableRefObject<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  }>;
  playerRef: React.MutableRefObject<{ x: number; z: number }>;
  cones: [number, number][];
  laneMinX: number;
  laneMaxX: number;
  passedCountRef: React.MutableRefObject<number>;
  onPassed: (n: number) => void;
  onConeHit: () => void;
  onDribbleComplete: () => void;
  flight: {
    yaw: number;
    pitch: number;
    power: number;
    from: [number, number];
    bounce: boolean;
  } | null;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const tFly = useRef(0);
  const hitLock = useRef(false);
  const completeLock = useRef(false);
  const hitPos = useRef(new THREE.Vector3());

  useFrame((_, dt) => {
    if (!mesh.current) return;

    if (flight) {
      const from = { x: flight.from[0], z: flight.from[1] };
      const { dirX, dirZ, impactX, impactY } = shotRay(
        flight.yaw,
        flight.pitch,
        from
      );
      // Full ray length to the wood/goal plane (keeps angled shots accurate)
      const rayDist = Math.max(0.5, Math.abs((GOAL_Z - from.z) / dirZ));
      // Angle from center (straight-on); bounce uses the same degrees, mirrored
      const fromCenter = Math.atan2(dirX, -dirZ);
      const bounceDirX = Math.sin(-fromCenter); // opposite side of center
      const bounceDirZ = Math.cos(-fromCenter); // back toward the field (+Z)

      const hitAt = flight.bounce ? 0.62 : 1;
      const rate = flight.bounce ? 0.85 : 0.95 + flight.power * 0.55;
      tFly.current = Math.min(1, tFly.current + dt * rate);
      const t = tFly.current;

      if (!flight.bounce || t <= hitAt) {
        const u = flight.bounce ? t / hitAt : t;
        const travel = flight.bounce
          ? rayDist * u
          : (rayDist + 1.2 + flight.power * 0.6) * u;
        const x = from.x + dirX * travel;
        const z = from.z + dirZ * travel;
        const y =
          0.25 +
          (impactY - 0.25) * u +
          Math.sin(u * Math.PI) * (0.28 + flight.power * 0.12);
        mesh.current.position.set(x, Math.max(0.2, y), z);
        if (flight.bounce && t >= hitAt * 0.98) {
          hitPos.current.set(impactX, Math.max(0.25, impactY), GOAL_Z + 0.08);
        }
      } else {
        // Slow, short rebound with a soft arc down to the ground (not straight drop)
        const b = (t - hitAt) / (1 - hitAt);
        const ease = 1 - Math.pow(1 - b, 1.6);
        const back = 0.2 * ease;
        const x = hitPos.current.x + bounceDirX * back;
        const z = hitPos.current.z + bounceDirZ * back;
        // Ease down with a small loft, then settle on the grass
        const loft = Math.sin(b * Math.PI) * 0.12;
        const y = Math.max(
          BALL_RADIUS,
          hitPos.current.y * (1 - ease * 0.92) + loft
        );
        mesh.current.position.set(x, y, z);
      }
      mesh.current.rotation.x += dt * (10 + flight.power * 6);
      mesh.current.rotation.y += dt * (flight.bounce && t > hitAt ? -6 : 4);
      return;
    }
    tFly.current = 0;

    if (phase === "dribble") {
      hitLock.current = false;
      completeLock.current = false;
      const k = keysRef.current;
      let vx = 0;
      let vz = 0;
      if (k.left) vx -= 1;
      if (k.right) vx += 1;
      if (k.up) vz -= 1;
      if (k.down) vz += 1;
      if (vx || vz) {
        const len = Math.hypot(vx, vz) || 1;
        playerRef.current.x += (vx / len) * PLAYER_SPEED * dt;
        playerRef.current.z += (vz / len) * PLAYER_SPEED * dt;
      }
      // Hard lane boundaries — can't skip around the sides
      playerRef.current.x = THREE.MathUtils.clamp(
        playerRef.current.x,
        laneMinX + BALL_RADIUS + 0.08,
        laneMaxX - BALL_RADIUS - 0.08
      );
      playerRef.current.z = THREE.MathUtils.clamp(playerRef.current.z, -4.2, 8.2);

      const i = passedCountRef.current;
      if (i < cones.length) {
        const [cx, cz] = cones[i];
        const d = Math.hypot(playerRef.current.x - cx, playerRef.current.z - cz);
        if (d < CONE_RADIUS + BALL_RADIUS) {
          if (!hitLock.current) {
            hitLock.current = true;
            onConeHit();
          }
        } else if (
          playerRef.current.z < cz - 0.12 &&
          Math.abs(playerRef.current.x - cx) <= CONE_GATE
        ) {
          // Must pass through the gate beside this cone — no side skips
          passedCountRef.current = i + 1;
          onPassed(passedCountRef.current);
          if (passedCountRef.current >= cones.length && !completeLock.current) {
            completeLock.current = true;
            onDribbleComplete();
          }
        }
      }
    }

    mesh.current.position.set(playerRef.current.x, 0.2, playerRef.current.z);
  });

  return (
    <SoccerBall
      ref={mesh}
      radius={BALL_RADIUS}
      position={[playerRef.current.x, 0.2, playerRef.current.z]}
    />
  );
}

function AimArrows({
  mode,
  origin,
  dirAngleRef,
  heightAngleRef,
  dirDirRef,
  heightDirRef,
  dirMeterRef,
  heightMeterRef,
}: {
  mode: "direction" | "height";
  origin: { x: number; z: number };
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

    if (aimLine.current) {
      const { impactX, impactY } = shotRay(yaw, pitch, origin);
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

    // Same line path — yellow for direction, blue for height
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
