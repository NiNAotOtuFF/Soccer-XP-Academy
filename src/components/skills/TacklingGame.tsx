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
const DEF_SPEED = 5.6;
/** Attacker is 5% slower than the defender */
const ATK_SPEED = DEF_SPEED * 0.95;
/** Must be this close to the ball (not just the player) to tackle */
const BALL_TACKLE_RANGE = 0.52;
const TACKLE_LUNGE = 0.85;
const FIELD_HALF_W = 6.5;
const FIELD_MIN_Z = -8;
const FIELD_MAX_Z = 8;
const ESCAPE_Z = FIELD_MIN_Z + 0.4;
const BALL_RADIUS = 0.18;

type Phase = "play" | "review" | "result" | "done";

type Keys = {
  w: boolean;
  a: boolean;
  s: boolean;
  d: boolean;
  f: boolean;
};

type TackleEvent = "clean" | "foul" | "ref" | "whiff" | "escape";

type AngleZone = "front" | "side" | "behind";

function clampField(x: number, z: number) {
  return {
    x: THREE.MathUtils.clamp(x, -FIELD_HALF_W, FIELD_HALF_W),
    z: THREE.MathUtils.clamp(z, FIELD_MIN_Z, FIELD_MAX_Z),
  };
}

function ballPosFromAttacker(atk: THREE.Vector3, facing: number, out: THREE.Vector3) {
  const fx = Math.sin(facing);
  const fz = -Math.cos(facing);
  return out.set(atk.x + fx * 0.42, BALL_RADIUS, atk.z + fz * 0.42);
}

/**
 * Based on where you contact the attacker relative to *their* facing
 * (not yours). Circle split into four 90° quarters:
 * front → clean, back → foul, left/right → ref's decision.
 */
function tackleZone(
  atkFacing: number,
  atkPos: THREE.Vector3,
  defPos: THREE.Vector3
): AngleZone {
  const dx = defPos.x - atkPos.x;
  const dz = defPos.z - atkPos.z;
  if (dx * dx + dz * dz < 1e-8) return "front";

  // Angle from attacker toward defender (same convention as facing)
  const toDef = Math.atan2(dx, -dz);
  let rel = toDef - atkFacing;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const a = Math.abs(rel);

  if (a <= Math.PI / 4) return "front"; // in front of the attacker
  if (a >= (3 * Math.PI) / 4) return "behind"; // behind the attacker
  return "side"; // attacker's left or right quarter
}

export function TacklingGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("play");
  const [makes, setMakes] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);

  const phaseRef = useRef<Phase>("play");
  const makesRef = useRef(0);
  const finishedRef = useRef(false);
  const keysRef = useRef<Keys>({ w: false, a: false, s: false, d: false, f: false });
  const fLatchRef = useRef(false);
  const tackleUsedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const resetAttempt = useCallback(
    (index: number) => {
      clearTimers();
      phaseRef.current = "play";
      setPhase("play");
      setFeedback(null);
      fLatchRef.current = false;
      tackleUsedRef.current = false;
      setSeed((s) => s + 1 + index);
    },
    [clearTimers]
  );

  useEffect(() => {
    resetAttempt(0);
    return () => clearTimers();
  }, [resetAttempt, clearTimers]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "a" || k === "s" || k === "d" || k === "f") {
        e.preventDefault();
        keysRef.current[k as keyof Keys] = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "a" || k === "s" || k === "d" || k === "f") {
        keysRef.current[k as keyof Keys] = false;
        if (k === "f") fLatchRef.current = false;
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const advanceAfterResult = useCallback(() => {
    const id = window.setTimeout(() => {
      setAttempt((prev) => {
        const next = prev + 1;
        if (next >= CHANCES) {
          finishedRef.current = true;
          phaseRef.current = "done";
          setPhase("done");
          recordSkillChallenge("tackling", makesRef.current * 20, 0);
        } else {
          resetAttempt(next);
        }
        return next;
      });
    }, 1200);
    timersRef.current.push(id);
  }, [recordSkillChallenge, resetAttempt]);

  const resolveMade = useCallback(
    (made: boolean, label: string) => {
      if (finishedRef.current) return;
      if (phaseRef.current === "result" || phaseRef.current === "done") return;
      phaseRef.current = "result";
      setPhase("result");

      if (made) {
        makesRef.current += 1;
        setMakes(makesRef.current);
        addXp(MAKE_XP, "Tackling — Clean Tackle");
        setNetXp((n) => n + MAKE_XP);
        setFeedback(`${label} +${MAKE_XP} XP`);
      } else {
        setMisses((m) => m + 1);
        addXp(MISS_XP, "Tackling — Miss");
        setNetXp((n) => n + MISS_XP);
        setFeedback(`${label} · ${MISS_XP} XP`);
      }
      advanceAfterResult();
    },
    [addXp, advanceAfterResult]
  );

  const onTackleEvent = useCallback(
    (event: TackleEvent) => {
      if (finishedRef.current) return;
      if (phaseRef.current !== "play") return;

      if (event === "escape") {
        resolveMade(false, "MISS · Broke through");
        return;
      }
      if (event === "whiff") {
        resolveMade(false, "MISS · Too far from ball");
        return;
      }
      if (event === "foul") {
        resolveMade(false, "FOUL");
        return;
      }
      if (event === "clean") {
        resolveMade(true, "Clean Tackle!");
        return;
      }
      // Side challenge — ref decides after 1s
      phaseRef.current = "review";
      setPhase("review");
      setFeedback("Ref's Decision");
      const id = window.setTimeout(() => {
        const clean = Math.random() < 0.5;
        resolveMade(clean, clean ? "Clean Tackle!" : "FOUL");
      }, 1000);
      timersRef.current.push(id);
    },
    [resolveMade]
  );

  const feedbackTone =
    feedback?.includes("Clean Tackle")
      ? "text-gold-400"
      : feedback?.includes("Ref's Decision")
        ? "text-amber-300"
        : "text-red-400";

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Tackling</h2>
            <p className="text-xs text-white/50">
              WASD to move · F once per round · Clean tackle from in front of the attacker.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="stat-pill">
              {Math.min(attempt + 1, CHANCES)}/{CHANCES}
            </span>
            <span className="stat-pill">{phase.toUpperCase()}</span>
            <span className="stat-pill">Makes {makes}</span>
            <span className="stat-pill">Misses {misses}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div className="relative h-[480px] w-full bg-pitch-950">
          <Canvas
            camera={{ position: [0, 14, 10], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.6} />
            <directionalLight position={[6, 16, 4]} intensity={1.2} />
            <Pitch />
            <EscapeLine />
            <World
              key={seed}
              active={phase === "play"}
              keysRef={keysRef}
              fLatchRef={fLatchRef}
              tackleUsedRef={tackleUsedRef}
              onEvent={onTackleEvent}
            />
            <CameraFollow />
          </Canvas>

          {feedback && (
            <p
              className={`pointer-events-none absolute inset-x-0 top-1/3 z-20 text-center font-display text-4xl ${feedbackTone}`}
            >
              {feedback}
            </p>
          )}

          {phase === "play" && (
            <p className="pointer-events-none absolute bottom-4 left-0 right-0 z-20 text-center text-sm text-white/70">
              Based on the <span className="text-white">attacker&apos;s</span> facing: front =
              clean · left/right = ref · behind = foul · one{" "}
              <span className="text-gold-400">F</span>
            </p>
          )}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-3">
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

function CameraFollow() {
  const target = useMemo(() => new THREE.Vector3(0, 14, 11), []);
  const look = useMemo(() => new THREE.Vector3(0, 0, -1), []);
  useFrame(({ camera }) => {
    camera.position.lerp(target, 0.08);
    camera.lookAt(look);
  });
  return null;
}

function Pitch() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[FIELD_HALF_W * 2 + 2, FIELD_MAX_Z - FIELD_MIN_Z + 2]} />
        <meshStandardMaterial color="#1b5e20" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[0.08, FIELD_MAX_Z - FIELD_MIN_Z]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[1.6, 1.72, 48]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

function EscapeLine() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, ESCAPE_Z]}>
      <planeGeometry args={[FIELD_HALF_W * 2, 0.18]} />
      <meshBasicMaterial color="#f87171" transparent opacity={0.55} />
    </mesh>
  );
}

function World({
  active,
  keysRef,
  fLatchRef,
  tackleUsedRef,
  onEvent,
}: {
  active: boolean;
  keysRef: React.MutableRefObject<Keys>;
  fLatchRef: React.MutableRefObject<boolean>;
  tackleUsedRef: React.MutableRefObject<boolean>;
  onEvent: (event: TackleEvent) => void;
}) {
  const defRef = useRef<THREE.Group>(null);
  const atkRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);

  const defPos = useRef(new THREE.Vector3(0, 0, 0.8));
  const atkPos = useRef(new THREE.Vector3((Math.random() - 0.5) * 5, 0, 5.8));
  const ballWorld = useRef(new THREE.Vector3(0, BALL_RADIUS, 5.8));
  const atkDir = useRef(new THREE.Vector2(0, -1));
  const dirTimer = useRef(0.35);
  const jukeCooldown = useRef(0);
  const feintSide = useRef(Math.random() < 0.5 ? 1 : -1);
  const doneRef = useRef(false);
  const facingDef = useRef(0);
  const facingAtk = useRef(0);
  const desired = useMemo(() => new THREE.Vector2(), []);
  const scratch = useMemo(() => new THREE.Vector2(), []);

  useFrame((_, dt) => {
    if (!active || doneRef.current) return;
    const keys = keysRef.current;

    let mx = 0;
    let mz = 0;
    if (keys.a) mx -= 1;
    if (keys.d) mx += 1;
    if (keys.w) mz -= 1;
    if (keys.s) mz += 1;
    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;
      facingDef.current = Math.atan2(mx, -mz);
    }

    // One tackle attempt per round
    if (keys.f && !fLatchRef.current && !tackleUsedRef.current) {
      fLatchRef.current = true;
      tackleUsedRef.current = true;

      ballPosFromAttacker(atkPos.current, facingAtk.current, ballWorld.current);

      const toBall = new THREE.Vector3().subVectors(ballWorld.current, defPos.current);
      if (toBall.lengthSq() > 1e-6) {
        toBall.normalize();
        const next = clampField(
          defPos.current.x + toBall.x * TACKLE_LUNGE,
          defPos.current.z + toBall.z * TACKLE_LUNGE
        );
        defPos.current.x = next.x;
        defPos.current.z = next.z;
      }

      ballPosFromAttacker(atkPos.current, facingAtk.current, ballWorld.current);
      const ballDist = Math.hypot(
        defPos.current.x - ballWorld.current.x,
        defPos.current.z - ballWorld.current.z
      );

      doneRef.current = true;
      if (ballDist > BALL_TACKLE_RANGE) {
        onEvent("whiff");
        return;
      }

      const zone = tackleZone(facingAtk.current, atkPos.current, defPos.current);
      if (zone === "front") onEvent("clean");
      else if (zone === "behind") onEvent("foul");
      else onEvent("ref");
      return;
    }

    if (mx !== 0 || mz !== 0) {
      const next = clampField(
        defPos.current.x + mx * DEF_SPEED * dt,
        defPos.current.z + mz * DEF_SPEED * dt
      );
      defPos.current.x = next.x;
      defPos.current.z = next.z;
    }

    const dx = atkPos.current.x - defPos.current.x;
    const dz = atkPos.current.z - defPos.current.z;
    const dist = Math.hypot(dx, dz);
    const defClosing = dist < 4.2 && dz < 1.2;

    jukeCooldown.current = Math.max(0, jukeCooldown.current - dt);
    dirTimer.current -= dt;

    const openSide = dx >= 0 ? 1 : -1;
    const laneX = THREE.MathUtils.clamp(
      atkPos.current.x + openSide * 2.4,
      -FIELD_HALF_W + 0.6,
      FIELD_HALF_W - 0.6
    );
    desired.set(laneX - atkPos.current.x, ESCAPE_Z - atkPos.current.z);
    if (desired.lengthSq() < 1e-4) desired.set(0, -1);
    desired.normalize();

    if (defClosing && dist < 2.6 && jukeCooldown.current <= 0) {
      feintSide.current *= Math.random() < 0.35 ? -1 : 1;
      scratch.set(feintSide.current, -0.35).normalize();
      desired.copy(scratch);
      jukeCooldown.current = 0.45 + Math.random() * 0.55;
      dirTimer.current = 0.25;
    } else if (defClosing && dist < 3.5) {
      scratch.set(dx, dz);
      if (scratch.lengthSq() > 1e-4) scratch.normalize();
      else scratch.set(feintSide.current, -1).normalize();
      desired.multiplyScalar(0.45).addScaledVector(scratch, 0.55).normalize();
    }

    if (dirTimer.current <= 0) {
      const wobble = (Math.random() - 0.5) * 0.9;
      scratch.set(Math.sin(wobble), -Math.cos(wobble * 0.4)).normalize();
      desired.lerp(scratch, 0.35).normalize();
      if (Math.abs(defPos.current.x - atkPos.current.x) < 1.5) {
        desired.x += openSide * 0.55;
        desired.normalize();
      }
      dirTimer.current = 0.4 + Math.random() * 0.9;
    }

    if (atkPos.current.x > FIELD_HALF_W - 1.1) desired.x = Math.min(desired.x, -0.4);
    if (atkPos.current.x < -FIELD_HALF_W + 1.1) desired.x = Math.max(desired.x, 0.4);

    const turnRate = defClosing ? 0.22 : 0.12;
    atkDir.current.lerp(desired, turnRate);
    if (atkDir.current.lengthSq() < 1e-6) atkDir.current.set(0, -1);
    atkDir.current.normalize();

    const laneClear = dist > 2.8 || Math.abs(dx) > 1.8;
    const speedMul = laneClear && atkDir.current.y < -0.35 ? 1.0 : 0.92;

    const ax = atkPos.current.x + atkDir.current.x * ATK_SPEED * speedMul * dt;
    const az = atkPos.current.z + atkDir.current.y * ATK_SPEED * speedMul * dt;
    const clamped = clampField(ax, az);
    if (clamped.x !== ax) {
      atkDir.current.x *= -1;
      feintSide.current *= -1;
    }
    if (clamped.z === FIELD_MAX_Z && az > FIELD_MAX_Z) {
      atkDir.current.y = -Math.abs(atkDir.current.y);
    }
    atkPos.current.x = clamped.x;
    atkPos.current.z = clamped.z;
    facingAtk.current = Math.atan2(atkDir.current.x, -atkDir.current.y);

    if (atkPos.current.z <= ESCAPE_Z) {
      doneRef.current = true;
      onEvent("escape");
      return;
    }

    if (defRef.current) {
      defRef.current.position.set(defPos.current.x, 0, defPos.current.z);
      defRef.current.rotation.y = facingDef.current;
    }
    if (atkRef.current) {
      atkRef.current.position.set(atkPos.current.x, 0, atkPos.current.z);
      atkRef.current.rotation.y = facingAtk.current;
    }
    if (ballRef.current) {
      ballPosFromAttacker(atkPos.current, facingAtk.current, ballWorld.current);
      ballRef.current.position.copy(ballWorld.current);
      ballRef.current.rotation.x += dt * 10;
      ballRef.current.rotation.y += dt * 4;
    }
  });

  return (
    <group>
      <PlayerBody ref={defRef} color="#1d4ed8" accent="#93c5fd" />
      <PlayerBody ref={atkRef} color="#b91c1c" accent="#fecaca" />
      <SoccerBall ref={ballRef} radius={BALL_RADIUS} position={[0, BALL_RADIUS, 5.5]} />
    </group>
  );
}

const PlayerBody = forwardRef<
  THREE.Group,
  { color: string; accent: string }
>(function PlayerBody({ color, accent }, ref) {
  const skin = "#e8b896";
  return (
    <group ref={ref}>
      <mesh position={[-0.12, 0.38, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.12, 0.38, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.35, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <capsuleGeometry args={[0.22, 0.38, 4, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[-0.34, 1.0, 0]} rotation={[0, 0, 0.35]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0.34, 1.0, 0]} rotation={[0, 0, -0.35]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.42, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <mesh position={[-0.12, 0.08, 0.06]} castShadow>
        <boxGeometry args={[0.16, 0.1, 0.28]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0.12, 0.08, 0.06]} castShadow>
        <boxGeometry args={[0.16, 0.1, 0.28]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 1.05, 0.2]}>
        <boxGeometry args={[0.28, 0.35, 0.04]} />
        <meshStandardMaterial color={accent} />
      </mesh>
    </group>
  );
});
