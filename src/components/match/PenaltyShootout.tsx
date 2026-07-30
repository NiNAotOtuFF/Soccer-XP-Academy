"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GlassCard } from "@/components/ui";
import { SoccerBall } from "@/components/skills/SoccerBall";

const SWEEP = 0.75;
const SWEEP_SPEED = 1.85;
const POWER_SWEEP_SPEED = 1.55;
const BALL_RADIUS = 0.2;
const GOAL_Z = -6.5;
const SPOT_Z = 4.2;
const GOAL_HALF_W = 4.2;
const GOAL_H = 3.4;
const KEEPER_REACH = 1.55;
const MAX_REG = 5;

type Phase =
  | "aim-dir"
  | "aim-height"
  | "aim-power"
  | "keeping"
  | "flying"
  | "between"
  | "done";

type KickSide = "home" | "away";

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

function aiShot(): { yaw: number; pitch: number; power: number } {
  // Elite opposition — almost always on target into a hard corner
  const roll = Math.random();
  if (roll < 0.08) {
    // Rare miss (wide or over)
    const yaw = (Math.random() < 0.5 ? -1 : 1) * (0.72 + Math.random() * 0.2);
    const pitch = Math.random() < 0.5 ? 0.85 + Math.random() * 0.2 : -0.55;
    const power = 0.55 + Math.random() * 0.35;
    return { yaw, pitch, power };
  }
  // Pick a corner: low/high × left/right, with tight placement
  const side = Math.random() < 0.5 ? -1 : 1;
  const high = Math.random() < 0.55;
  const yaw = side * (0.52 + Math.random() * 0.18); // deep into the side net
  const pitch = high
    ? 0.45 + Math.random() * 0.28 // top corner
    : -0.35 - Math.random() * 0.2; // skimming the grass
  const power = 0.72 + Math.random() * 0.26; // firm strike
  return { yaw, pitch, power };
}

function pensDecided(
  home: number,
  away: number,
  homeTaken: number,
  awayTaken: number
): boolean {
  if (homeTaken < MAX_REG || awayTaken < MAX_REG) {
    const homeLeft = MAX_REG - homeTaken;
    const awayLeft = MAX_REG - awayTaken;
    if (home > away + awayLeft) return true;
    if (away > home + homeLeft) return true;
    return false;
  }
  // Sudden death — decide only once both have taken the same number of kicks
  if (homeTaken === awayTaken) return home !== away;
  return false;
}

export function PenaltyShootout({
  onComplete,
}: {
  onComplete: (pens: { home: number; away: number }) => void;
}) {
  const [phase, setPhase] = useState<Phase>("aim-dir");
  const [kicker, setKicker] = useState<KickSide>("home");
  const [homePens, setHomePens] = useState(0);
  const [awayPens, setAwayPens] = useState(0);
  const [homeTaken, setHomeTaken] = useState(0);
  const [awayTaken, setAwayTaken] = useState(0);
  const [feedback, setFeedback] = useState<string | null>("You shoot first — lock aim with Space");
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
  const kickerRef = useRef<KickSide>("home");
  const homePensRef = useRef(0);
  const awayPensRef = useRef(0);
  const homeTakenRef = useRef(0);
  const awayTakenRef = useRef(0);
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
  const keeperPosRef = useRef({ x: 0, y: 0 });
  const diveRef = useRef<{ active: boolean; dir: number; height: number }>({
    active: false,
    dir: 0,
    height: 1.2,
  });
  const keysRef = useRef({ a: false, d: false, w: false, s: false });
  const confirmRef = useRef<() => void>(() => undefined);
  const finishKickRef = useRef<(scored: boolean) => void>(() => undefined);
  /** Bumps when keeper should snap to center (start of keeping turn) */
  const [keeperReset, setKeeperReset] = useState(0);

  const resetAim = useCallback(() => {
    setFlight(null);
    diveRef.current = { active: false, dir: 0, height: 1.2 };
    keeperPosRef.current = { x: 0, y: 0 };
    dirAngleRef.current = 0;
    heightAngleRef.current = 0;
    powerRef.current = 0;
    dirDirRef.current = 1;
    heightDirRef.current = -1;
    powerDirRef.current = 1;
  }, []);

  const finishKick = useCallback(
    (scored: boolean) => {
      const side = kickerRef.current;
      if (side === "home") {
        homeTakenRef.current += 1;
        setHomeTaken(homeTakenRef.current);
        if (scored) {
          homePensRef.current += 1;
          setHomePens(homePensRef.current);
        }
      } else {
        awayTakenRef.current += 1;
        setAwayTaken(awayTakenRef.current);
        if (scored) {
          awayPensRef.current += 1;
          setAwayPens(awayPensRef.current);
        }
      }

      setFeedback(
        scored
          ? side === "home"
            ? "GOAL!"
            : "THEY SCORE"
          : side === "home"
            ? "SAVED / MISS"
            : "SAVE!"
      );

      window.setTimeout(() => {
        const h = homePensRef.current;
        const a = awayPensRef.current;
        const ht = homeTakenRef.current;
        const at = awayTakenRef.current;

        if (pensDecided(h, a, ht, at)) {
          phaseRef.current = "done";
          setPhase("done");
          setFeedback(
            h > a ? `Academy wins ${h}-${a} on pens!` : `Visitors win ${a}-${h} on pens!`
          );
          window.setTimeout(() => onComplete({ home: h, away: a }), 1600);
          return;
        }

        // Alternate; after 5 each stay alternating (sudden death)
        const next: KickSide =
          ht === at ? "home" : ht > at ? "away" : "home";
        kickerRef.current = next;
        setKicker(next);
        resetAim();

        if (next === "home") {
          phaseRef.current = "aim-dir";
          setPhase("aim-dir");
          setFeedback("Your kick — set DIRECTION");
        } else {
          phaseRef.current = "keeping";
          setPhase("keeping");
          diveRef.current = { active: false, dir: 0, height: 1.2 };
          keeperPosRef.current = { x: 0, y: 0 };
          setKeeperReset((n) => n + 1);
          setFeedback("SAVE IT — WASD move · F dive");
          // AI shoots after a short setup window
          window.setTimeout(() => {
            if (phaseRef.current !== "keeping") return;
            const { yaw, pitch, power } = aiShot();
            const from = { ...spotRef.current };
            const { impactX, impactY, t } = shotRay(yaw, pitch, from, power);
            const onTarget = inGoal(impactX, impactY, t);

            phaseRef.current = "flying";
            setPhase("flying");

            // Judge the save near impact using live keeper position / dive
            window.setTimeout(() => {
              const kp = keeperPosRef.current;
              const dive = diveRef.current;
              const reachX = dive.active ? KEEPER_REACH * 1.45 : KEEPER_REACH * 0.9;
              const handX = kp.x + (dive.active ? dive.dir * 1.25 : 0);
              const handY = dive.active ? dive.height : 1.2;
              const dist = Math.hypot(impactX - handX, (impactY - handY) * 0.65);
              const saved = onTarget && dist < reachX;
              const scored = onTarget && !saved;
              setFlight({
                yaw,
                pitch,
                power,
                from: [from.x, from.z],
                impactX,
                impactY,
                saved: onTarget && saved,
              });
              window.setTimeout(() => finishKickRef.current(scored), 1200);
            }, 550);

            // Start flight visually immediately (save flag updated shortly after)
            setFlight({
              yaw,
              pitch,
              power,
              from: [from.x, from.z],
              impactX,
              impactY,
              saved: false,
            });
          }, 1800);
        }
      }, 1400);
    },
    [onComplete, resetAim]
  );

  finishKickRef.current = finishKick;

  const confirmAim = useCallback(() => {
    if (phaseRef.current === "aim-dir") {
      phaseRef.current = "aim-height";
      setPhase("aim-height");
      heightAngleRef.current = 0;
      setFeedback("Direction locked — set HEIGHT");
      return;
    }
    if (phaseRef.current === "aim-height") {
      phaseRef.current = "aim-power";
      setPhase("aim-power");
      powerRef.current = 0;
      setFeedback("Height locked — set POWER");
      return;
    }
    if (phaseRef.current !== "aim-power") return;

    const yaw = dirAngleRef.current;
    const pitch = heightAngleRef.current;
    const power = THREE.MathUtils.clamp(powerRef.current, 0.08, 1);
    const from = { ...spotRef.current };
    const { impactX, impactY, t } = shotRay(yaw, pitch, from, power);
    const onTarget = inGoal(impactX, impactY, t);

    // AI keeper — strong but beatable in corners with power
    const aiReach = 3.1 * (1.1 - power * 0.35);
    const dist = Math.hypot(impactX, impactY - 1.55);
    const saved = onTarget && dist <= aiReach;
    const scored = onTarget && !saved;

    phaseRef.current = "flying";
    setPhase("flying");
    setFlight({
      yaw,
      pitch,
      power,
      from: [from.x, from.z],
      impactX,
      impactY,
      saved: onTarget && saved,
    });
    window.setTimeout(() => finishKickRef.current(scored), 1500);
  }, []);

  confirmRef.current = confirmAim;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "KeyA") keysRef.current.a = true;
      if (e.code === "KeyD") keysRef.current.d = true;
      if (e.code === "KeyW") keysRef.current.w = true;
      if (e.code === "KeyS") keysRef.current.s = true;
      if (e.code === "KeyF" && phaseRef.current === "keeping") {
        e.preventDefault();
        const k = keysRef.current;
        const dir = k.a && !k.d ? -1 : k.d && !k.a ? 1 : Math.sign(keeperPosRef.current.x) || -1;
        const height = k.w ? 2.2 : k.s ? 0.55 : 1.25;
        diveRef.current = { active: true, dir, height };
      }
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
      if (e.code === "KeyA") keysRef.current.a = false;
      if (e.code === "KeyD") keysRef.current.d = false;
      if (e.code === "KeyW") keysRef.current.w = false;
      if (e.code === "KeyS") keysRef.current.s = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const marks = (taken: number, scored: number, side: KickSide) => {
    const dots = [];
    const totalShown = Math.max(MAX_REG, taken);
    for (let i = 0; i < totalShown; i++) {
      let cls = "bg-white/20";
      if (i < taken) cls = i < scored ? "bg-emerald-400" : "bg-red-400";
      else if (side === kicker && phase !== "done" && i === taken) cls = "bg-gold-400 animate-pulse";
      dots.push(<span key={i} className={`inline-block h-2.5 w-2.5 rounded-full ${cls}`} />);
    }
    return dots;
  };

  return (
    <GlassCard hover={false} className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-display text-2xl text-gold-400">Penalty Shootout</h2>
          <p className="text-xs text-white/50">
            Same aim system as skills · When keeping: WASD move, F dive
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="stat-pill">
            Academy {homePens}–{awayPens} Visitors
          </span>
          <span className="stat-pill">
            {phase === "keeping"
              ? "KEEPING"
              : phase === "aim-dir"
                ? "SET DIRECTION"
                : phase === "aim-height"
                  ? "SET HEIGHT"
                  : phase === "aim-power"
                    ? "SET POWER"
                    : phase.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="flex justify-center gap-8 border-b border-white/5 px-4 py-2 text-xs text-white/60">
        <div className="flex items-center gap-2">
          <span>You</span>
          <div className="flex gap-1">{marks(homeTaken, homePens, "home")}</div>
        </div>
        <div className="flex items-center gap-2">
          <span>Them</span>
          <div className="flex gap-1">{marks(awayTaken, awayPens, "away")}</div>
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
          <ShootoutKeeper
            flight={kicker === "home" ? flight : null}
            playerControl={kicker === "away" && (phase === "keeping" || phase === "flying")}
            keysRef={keysRef}
            keeperPosRef={keeperPosRef}
            diveRef={diveRef}
            snapCenter={keeperReset}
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
              feedback.includes("GOAL") || feedback.includes("SAVE!") || feedback.includes("wins")
                ? "text-gold-400"
                : feedback.includes("THEY") || feedback.includes("MISS")
                  ? "text-red-400"
                  : "text-white"
            }`}
          >
            {feedback}
          </div>
        )}

        {phase === "aim-dir" && (
          <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
            <p>Lock direction · Space</p>
            <div className="mx-auto flex max-w-md justify-center">
              <Meter label="Direction" meterRef={dirMeterRef} />
            </div>
          </div>
        )}
        {phase === "aim-height" && (
          <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
            <p>Lock height · Space</p>
            <div className="mx-auto flex max-w-md justify-center">
              <Meter label="Height" meterRef={heightMeterRef} />
            </div>
          </div>
        )}
        {phase === "aim-power" && (
          <div className="pointer-events-none absolute bottom-3 left-0 right-0 space-y-2 text-center text-sm text-white/70">
            <p>Set power · Space to shoot</p>
            <div className="mx-auto flex max-w-md justify-center">
              <PowerMeter
                powerRef={powerRef}
                powerDirRef={powerDirRef}
                meterRef={powerMeterRef}
              />
            </div>
          </div>
        )}
        {phase === "keeping" && (
          <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-sm text-white/70">
            <p>
              <span className="text-gold-400">WASD</span> along the line ·{" "}
              <span className="text-gold-400">F</span> dive (hold A/D + W/S for side/height)
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3 p-4">
        {(phase === "aim-dir" || phase === "aim-height" || phase === "aim-power") && (
          <button type="button" className="btn-primary" onClick={confirmAim}>
            {phase === "aim-dir"
              ? "Lock Direction"
              : phase === "aim-height"
                ? "Lock Height"
                : "Shoot"}
          </button>
        )}
      </div>
    </GlassCard>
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
      <mesh position={[0, GOAL_H / 2, -0.55]}>
        <planeGeometry args={[GOAL_HALF_W * 2, GOAL_H]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.14} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function ShootoutKeeper({
  flight,
  playerControl,
  keysRef,
  keeperPosRef,
  diveRef,
  snapCenter,
  recenter,
}: {
  flight: {
    impactX: number;
    impactY: number;
    saved: boolean;
  } | null;
  playerControl: boolean;
  keysRef: React.MutableRefObject<{ a: boolean; d: boolean; w: boolean; s: boolean }>;
  keeperPosRef: React.MutableRefObject<{ x: number; y: number }>;
  diveRef: React.MutableRefObject<{ active: boolean; dir: number; height: number }>;
  snapCenter: number;
  recenter: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  const standX = useRef(0);
  const diveStartX = useRef(0);
  const flightId = useRef<typeof flight>(null);
  const diveAnim = useRef(0);
  const lastSnap = useRef(-1);

  useFrame((_, dt) => {
    if (!group.current) return;

    // Teleport to middle when a new keeping turn starts
    if (snapCenter !== lastSnap.current) {
      lastSnap.current = snapCenter;
      group.current.position.set(0, 0, GOAL_Z + 0.2);
      group.current.rotation.set(0, 0, 0);
      standX.current = 0;
      diveAnim.current = 0;
      diveStartX.current = 0;
      keeperPosRef.current = { x: 0, y: 0 };
    }

    if (playerControl && !flight) {
      const k = keysRef.current;
      let vx = 0;
      if (k.a) vx -= 1;
      if (k.d) vx += 1;
      group.current.position.x = THREE.MathUtils.clamp(
        group.current.position.x + vx * 5.5 * dt,
        -3.5,
        3.5
      );
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, 0, 10, dt);
      group.current.position.z = GOAL_Z + 0.2;
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, 0, 10, dt);
      group.current.rotation.y = 0;
      group.current.rotation.x = 0;

      if (diveRef.current.active) {
        diveAnim.current = Math.min(1, diveAnim.current + dt * 3.2);
        const d = diveAnim.current;
        const ease = d * d * (3 - 2 * d);
        const dir = diveRef.current.dir;
        group.current.position.x = THREE.MathUtils.clamp(
          group.current.position.x + dir * 4.2 * dt,
          -3.6,
          3.6
        );
        group.current.position.y = Math.sin(ease * Math.PI) * (diveRef.current.height * 0.22);
        group.current.rotation.z = dir * (Math.PI / 2 - 0.15) * ease;
      } else {
        diveAnim.current = 0;
      }

      keeperPosRef.current = {
        x: group.current.position.x,
        y: group.current.position.y,
      };
      standX.current = group.current.position.x;
      return;
    }

    if (flight) {
      if (flightId.current !== flight) {
        flightId.current = flight;
        t.current = 0;
        diveStartX.current = group.current.position.x;
      }
      t.current = Math.min(1, t.current + dt * 0.95);
      const u = t.current;
      const diveEnd = 0.52;
      const recoverStart = 0.58;
      const diveDir = Math.sign(flight.impactX || 1);
      const targetX = THREE.MathUtils.clamp(flight.impactX * 0.95, -3.4, 3.4);

      if (u < recoverStart) {
        const d = Math.min(1, u / diveEnd);
        const ease = d * d * (3 - 2 * d);
        const stretch = Math.sin(Math.min(1, d * 1.1) * Math.PI * 0.5);
        const settle = Math.pow(THREE.MathUtils.clamp((d - 0.25) / 0.75, 0, 1), 1.25);
        const diveX =
          THREE.MathUtils.lerp(diveStartX.current, targetX, stretch) + diveDir * settle * 1.15;
        group.current.position.x = diveX;
        standX.current = THREE.MathUtils.clamp(diveX, -3.4, 3.4);
        const peakY = Math.max(0.25, flight.impactY * 0.5 - 0.25);
        const arcY = peakY * Math.sin(Math.min(1, d * 1.05) * Math.PI);
        group.current.position.y = Math.max(0.16, arcY * (1 - settle * 0.82));
        group.current.position.z = GOAL_Z + 0.2;
        group.current.rotation.z = THREE.MathUtils.lerp(0, -diveDir * (Math.PI / 2 - 0.1), ease);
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
        group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, 0, blend);
      }
      keeperPosRef.current = { x: group.current.position.x, y: group.current.position.y };
    } else {
      flightId.current = null;
      t.current = 0;
      diveAnim.current = 0;
      const targetX = recenter ? 0 : standX.current;
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, targetX, 5, dt);
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, 0, 8, dt);
      group.current.position.z = GOAL_Z + 0.2;
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, 0, 8, dt);
      if (recenter) standX.current = group.current.position.x;
      keeperPosRef.current = { x: group.current.position.x, y: group.current.position.y };
    }
  });

  return (
    <group ref={group} position={[0, 0, GOAL_Z + 0.2]}>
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
      tFly.current = Math.min(1, tFly.current + dt * (flight.saved ? speed * 0.9 : speed));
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
          const y = 0.25 + (savePos.current.y - 0.25) * u + Math.sin(u * Math.PI) * 0.25;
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
