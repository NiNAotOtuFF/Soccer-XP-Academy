"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useGameStore } from "@/store/gameStore";
import { GlassCard } from "@/components/ui";
import { SoccerBall } from "@/components/skills/SoccerBall";

const CHANCES = 5;
const MAKE_XP = 40;
const MISS_XP = -15;
const GOAL_Z = -7.0;
const GOAL_HALF_W = 3.2;
const GOAL_H = 2.6;
/** Elite free-kick keeper — tracks the ball hard; only extreme corners beat him */
const KEEPER_REACH = 3.22;
const WALL_HEIGHT = 1.85;
/** Caps how far you can draw — stops endless scribbling */
const MAX_STROKE_PX = 720;
/** Must start the draw on/near the ball (screen px) */
const MAX_START_DIST_FROM_BALL_PX = 70;
/** End of stroke must get meaningfully closer to the goal on screen */
const MIN_PROGRESS_TOWARD_GOAL_PX = 160;

type Phase = "draw" | "flying" | "result" | "done";

type KickSpot = {
  label: string;
  x: number;
  z: number;
  wallX: number;
  wallZ: number;
  wallW: number;
};

/** 2 left, 2 right, 1 center — closer so the ball is easy to see */
const SPOTS: KickSpot[] = [
  { label: "Left 1", x: -4.5, z: 6.2, wallX: -2.0, wallZ: -1.4, wallW: 4.0 },
  { label: "Left 2", x: -3.8, z: 7.2, wallX: -1.7, wallZ: -0.8, wallW: 3.8 },
  { label: "Right 1", x: 4.5, z: 6.2, wallX: 2.0, wallZ: -1.4, wallW: 4.0 },
  { label: "Right 2", x: 3.8, z: 7.2, wallX: 1.7, wallZ: -0.8, wallW: 3.8 },
  { label: "Center Far", x: 0, z: 9.0, wallX: 0, wallZ: 0.4, wallW: 4.4 },
];

const BALL_RADIUS = 0.2;

function pathAtZ(pts: THREE.Vector3[], z: number): { x: number; y: number } | null {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dz = b.z - a.z;
    if (Math.abs(dz) < 1e-6) continue;
    const t = (z - a.z) / dz;
    if (t < -0.02 || t > 1.02) continue;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  return null;
}

function evaluatePath(
  pts: THREE.Vector3[],
  spot: KickSpot
): { scored: boolean; reason: "make" | "wall" | "keeper" | "wide" | "short" } {
  if (pts.length < 2) return { scored: false, reason: "short" };

  const atWall = pathAtZ(pts, spot.wallZ);
  if (atWall) {
    const inWallX = Math.abs(atWall.x - spot.wallX) <= spot.wallW / 2 + 0.2;
    if (inWallX && atWall.y < WALL_HEIGHT + 0.15) {
      return { scored: false, reason: "wall" };
    }
  }

  const atGoal = pathAtZ(pts, GOAL_Z);
  if (!atGoal) return { scored: false, reason: "wide" };
  if (Math.abs(atGoal.x) > GOAL_HALF_W || atGoal.y < 0.12 || atGoal.y > GOAL_H) {
    return { scored: false, reason: "wide" };
  }

  const dist = Math.hypot(atGoal.x * 1.05, (atGoal.y - 1.25) * 0.95);
  if (dist <= KEEPER_REACH) return { scored: false, reason: "keeper" };
  return { scored: true, reason: "make" };
}

/** Keep the ball flying past the goal line on misses (and slightly into the net on makes). */
function extendPathPastGoal(path: THREE.Vector3[], extra: number): THREE.Vector3[] {
  if (path.length < 2 || extra <= 0) return path.map((p) => p.clone());
  const out = path.map((p) => p.clone());
  const a = out[out.length - 2];
  const b = out[out.length - 1];
  const dir = new THREE.Vector3().subVectors(b, a);
  if (dir.lengthSq() < 1e-8) {
    dir.set(0, 0, -1);
  } else {
    dir.normalize();
  }
  const steps = Math.max(4, Math.ceil(extra * 1.2));
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const p = b.clone().addScaledVector(dir, extra * u);
    p.y = Math.max(0.12, p.y - u * u * 1.6);
    out.push(p);
  }
  return out;
}

/**
 * Convert the screen stroke into a 3D path that sits under the cursor:
 * each point is the camera ray through that pixel, hit on a depth plane
 * that advances from the ball to the goal along the stroke.
 */
function screenStrokeToFlightPath(
  screenPts: { x: number; y: number }[],
  width: number,
  height: number,
  spot: KickSpot,
  camera: THREE.Camera | null
): THREE.Vector3[] {
  const n = screenPts.length;
  const shaped: THREE.Vector3[] = [];
  const ndc = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane();
  const hit = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1);
    const z = THREE.MathUtils.lerp(spot.z, GOAL_Z, u);
    const p = screenPts[i];

    if (camera) {
      ndc.set((p.x / width) * 2 - 1, -(p.y / height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      // XY plane at this depth — ray hit is exactly under the cursor
      plane.set(new THREE.Vector3(0, 0, 1), -z);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        shaped.push(
          new THREE.Vector3(hit.x, Math.max(0.18, hit.y), z)
        );
        continue;
      }
    }

    // Fallback if camera/ray fails
    const start = screenPts[0];
    const dx = (p.x - start.x) / width;
    const dy = (start.y - p.y) / height;
    shaped.push(
      new THREE.Vector3(
        spot.x + dx * 14,
        Math.max(0.22, 0.22 + dy * 3.2),
        z
      )
    );
  }

  shaped[0].set(spot.x, BALL_RADIUS, spot.z);
  shaped[shaped.length - 1].z = GOAL_Z;

  const out: THREE.Vector3[] = [];
  const total = 64;
  for (let i = 0; i <= total; i++) {
    const u = i / total;
    const f = u * (shaped.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(shaped.length - 1, i0 + 1);
    const t = f - i0;
    const a = shaped[i0];
    const b = shaped[i1];
    out.push(
      new THREE.Vector3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t,
        a.z + (b.z - a.z) * t
      )
    );
  }
  return out;
}

function projectToScreen(
  world: THREE.Vector3,
  camera: THREE.Camera,
  width: number,
  height: number
) {
  const v = world.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
  };
}

function clearStroke(
  screenPtsRef: React.MutableRefObject<{ x: number; y: number }[]>,
  strokeLenRef: React.MutableRefObject<number>,
  setScreenPts: (p: { x: number; y: number }[]) => void,
  setStrokeLen: (n: number) => void
) {
  screenPtsRef.current = [];
  strokeLenRef.current = 0;
  setScreenPts([]);
  setStrokeLen(0);
}

export function FreeKickGame({ onExit }: { onExit: () => void }) {
  const addXp = useGameStore((s) => s.addXp);
  const recordSkillChallenge = useGameStore((s) => s.recordSkillChallenge);

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("draw");
  const [makes, setMakes] = useState(0);
  const [misses, setMisses] = useState(0);
  const [netXp, setNetXp] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [screenPts, setScreenPts] = useState<{ x: number; y: number }[]>([]);
  const [strokeLen, setStrokeLen] = useState(0);
  const [flightPath, setFlightPath] = useState<THREE.Vector3[] | null>(null);
  const [flightOutcome, setFlightOutcome] = useState<"make" | "miss" | "save">("miss");
  const [impact, setImpact] = useState<{ x: number; y: number } | null>(null);
  const ballPosRef = useRef(new THREE.Vector3(0, BALL_RADIUS, SPOTS[0].z));

  const phaseRef = useRef<Phase>("draw");
  const drawingRef = useRef(false);
  const screenPtsRef = useRef<{ x: number; y: number }[]>([]);
  const strokeLenRef = useRef(0);
  const finishedRef = useRef(false);
  const makesRef = useRef(0);
  const attemptRef = useRef(0);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const viewSizeRef = useRef({ w: 1, h: 1 });
  const stageRef = useRef<HTMLDivElement>(null);

  const spot = SPOTS[attempt] ?? SPOTS[0];

  const resetKick = useCallback((index: number) => {
    attemptRef.current = index;
    drawingRef.current = false;
    screenPtsRef.current = [];
    strokeLenRef.current = 0;
    setScreenPts([]);
    setStrokeLen(0);
    setFlightPath(null);
    setFlightOutcome("miss");
    setImpact(null);
    const s = SPOTS[index] ?? SPOTS[0];
    ballPosRef.current.set(s.x, BALL_RADIUS, s.z);
    setFeedback(null);
    phaseRef.current = "draw";
    setPhase("draw");
  }, []);

  useEffect(() => {
    resetKick(0);
  }, [resetKick]);

  const finishKick = useCallback(
    (scored: boolean, reason: string) => {
      if (scored) {
        makesRef.current += 1;
        setMakes(makesRef.current);
        addXp(MAKE_XP, "Free Kick — MAKE!");
        setNetXp((n) => n + MAKE_XP);
        setFeedback(`MAKE! +${MAKE_XP} XP`);
      } else {
        setMisses((m) => m + 1);
        addXp(MISS_XP, "Free Kick — Miss");
        setNetXp((n) => n + MISS_XP);
        const msg =
          reason === "wall" ? "HIT THE WALL" : reason === "keeper" ? "SAVED" : "MISS";
        setFeedback(`${msg} · ${MISS_XP} XP`);
      }

      phaseRef.current = "result";
      setPhase("result");

      window.setTimeout(() => {
        setAttempt((prev) => {
          const next = prev + 1;
          if (next >= CHANCES) {
            finishedRef.current = true;
            phaseRef.current = "done";
            setPhase("done");
            recordSkillChallenge("free-kick", makesRef.current * 20, 0);
          } else {
            resetKick(next);
          }
          return next;
        });
      }, 1200);
    },
    [addXp, recordSkillChallenge, resetKick]
  );

  const onStrokeComplete = useCallback(
    (pts: { x: number; y: number }[]) => {
      if (phaseRef.current !== "draw" || finishedRef.current) return;
      const stage = stageRef.current;
      const cam = cameraRef.current;
      if (!stage || !cam) return;

      const rect = stage.getBoundingClientRect();
      const current = SPOTS[attemptRef.current] ?? SPOTS[0];
      const vw = viewSizeRef.current.w || rect.width;
      const vh = viewSizeRef.current.h || rect.height;
      const sx = vw / rect.width;
      const sy = vh / rect.height;
      const mapped = pts.map((p) => ({ x: p.x * sx, y: p.y * sy }));

      // Must start the draw on the ball (far back) — no mid-pitch cheats
      const ballScreen = projectToScreen(
        new THREE.Vector3(current.x, BALL_RADIUS, current.z),
        cam,
        vw,
        vh
      );
      const startDist = Math.hypot(
        mapped[0].x - ballScreen.x,
        mapped[0].y - ballScreen.y
      );
      if (startDist > MAX_START_DIST_FROM_BALL_PX) {
        setFeedback("Start on the ball — shoot from the spot");
        clearStroke(screenPtsRef, strokeLenRef, setScreenPts, setStrokeLen);
        window.setTimeout(() => setFeedback(null), 1200);
        return;
      }

      if (pts.length < 2) {
        clearStroke(screenPtsRef, strokeLenRef, setScreenPts, setStrokeLen);
        return;
      }

      // Must drag toward the goal (get closer to goal on screen)
      const goalScreen = projectToScreen(
        new THREE.Vector3(0, 1.2, GOAL_Z),
        cam,
        vw,
        vh
      );
      const startToGoal = Math.hypot(
        mapped[0].x - goalScreen.x,
        mapped[0].y - goalScreen.y
      );
      const endToGoal = Math.hypot(
        mapped[mapped.length - 1].x - goalScreen.x,
        mapped[mapped.length - 1].y - goalScreen.y
      );
      const progress = startToGoal - endToGoal;
      if (progress < MIN_PROGRESS_TOWARD_GOAL_PX) {
        setFeedback("Pull the line all the way toward the goal");
        clearStroke(screenPtsRef, strokeLenRef, setScreenPts, setStrokeLen);
        window.setTimeout(() => setFeedback(null), 1200);
        return;
      }

      const path = screenStrokeToFlightPath(mapped, vw, vh, current, cam);

      // Full free-kick distance required (spot is far back)
      const requiredDepth = Math.abs(current.z - GOAL_Z) * 0.92;
      const depth = Math.abs(path[0].z - path[path.length - 1].z);
      if (depth < requiredDepth) {
        setFeedback("Not far enough — full free-kick distance required");
        clearStroke(screenPtsRef, strokeLenRef, setScreenPts, setStrokeLen);
        window.setTimeout(() => setFeedback(null), 1200);
        return;
      }

      const result = evaluatePath(path, current);
      const atGoal = pathAtZ(path, GOAL_Z);
      const outcome: "make" | "miss" | "save" =
        result.reason === "keeper" ? "save" : result.scored ? "make" : "miss";

      // Misses continue past the goal; makes stop in the net; saves rebound
      const flight =
        outcome === "miss"
          ? extendPathPastGoal(path, 11)
          : outcome === "make"
            ? extendPathPastGoal(path, 1.4)
            : path;

      phaseRef.current = "flying";
      setPhase("flying");
      setFlightPath(flight);
      setFlightOutcome(outcome);
      setScreenPts([]);
      setStrokeLen(0);
      strokeLenRef.current = 0;
      setImpact(atGoal ? { x: atGoal.x, y: atGoal.y } : null);

      const flightMs = outcome === "miss" ? 2200 : outcome === "save" ? 1650 : 1400;
      window.setTimeout(() => {
        finishKick(result.scored, result.reason);
      }, flightMs);
    },
    [finishKick]
  );

  const localPos = (e: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0 };
    const rect = stage.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  return (
    <div className="space-y-4">
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="font-display text-2xl text-gold-400">Free Kick Challenge</h2>
            <p className="text-xs text-white/50">
              Draw the shot with your mouse — must start on the ball from far back.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="stat-pill">
              {Math.min(attempt + 1, CHANCES)}/{CHANCES} · {spot.label}
            </span>
            <span className="stat-pill">{phase.toUpperCase()}</span>
            <span className="stat-pill">Makes {makes}</span>
            <span className="stat-pill">Misses {misses}</span>
            <span className="stat-pill">XP {netXp >= 0 ? `+${netXp}` : netXp}</span>
          </div>
        </div>

        <div
          ref={stageRef}
          className="relative h-[480px] w-full touch-none bg-pitch-950"
        >
          <Canvas
            camera={{ position: [0, 12, 16], fov: 42 }}
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
          >
            <color attach="background" args={["#061f09"]} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[8, 16, 6]} intensity={1.15} />
            <Pitch />
            <Goal />
            <Wall spot={spot} />
            <Goalkeeper
              ballPosRef={ballPosRef}
              tracking={phase === "flying"}
              recenter={phase === "draw"}
            />
            <Ball
              spot={spot}
              flightPath={flightPath}
              outcome={flightOutcome}
              ballPosRef={ballPosRef}
            />
            {phase === "draw" && <StartRing spot={spot} />}
            <FlightGhost path={flightPath} />
            <CameraRig spot={spot} cameraRef={cameraRef} viewSizeRef={viewSizeRef} />
          </Canvas>

          {/* Exact cursor drawing — SVG sits on the pointer */}
          {phase === "draw" && (
            <div
              className="absolute inset-0 z-10 cursor-crosshair"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drawingRef.current = true;
                const p = localPos(e);
                screenPtsRef.current = [p];
                strokeLenRef.current = 0;
                setScreenPts([p]);
                setStrokeLen(0);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                if (strokeLenRef.current >= MAX_STROKE_PX) return;
                const p = localPos(e);
                const last = screenPtsRef.current[screenPtsRef.current.length - 1];
                if (!last) return;
                const step = Math.hypot(p.x - last.x, p.y - last.y);
                if (step < 2) return;

                let next = p;
                let add = step;
                // Clamp this segment so total ink never exceeds the max
                if (strokeLenRef.current + step > MAX_STROKE_PX) {
                  const remain = MAX_STROKE_PX - strokeLenRef.current;
                  const t = remain / step;
                  next = {
                    x: last.x + (p.x - last.x) * t,
                    y: last.y + (p.y - last.y) * t,
                  };
                  add = remain;
                }

                strokeLenRef.current += add;
                screenPtsRef.current = [...screenPtsRef.current, next];
                setScreenPts(screenPtsRef.current);
                setStrokeLen(strokeLenRef.current);

                if (strokeLenRef.current >= MAX_STROKE_PX) {
                  drawingRef.current = false;
                  onStrokeComplete([...screenPtsRef.current]);
                }
              }}
              onPointerUp={() => {
                if (!drawingRef.current) return;
                drawingRef.current = false;
                onStrokeComplete([...screenPtsRef.current]);
              }}
            >
              <svg className="pointer-events-none absolute inset-0 h-full w-full">
                {screenPts.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={strokeLen >= MAX_STROKE_PX * 0.9 ? "#fbbf24" : "#f8fafc"}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={screenPts.map((p) => `${p.x},${p.y}`).join(" ")}
                  />
                )}
                {screenPts.length > 0 && (
                  <circle
                    cx={screenPts[screenPts.length - 1].x}
                    cy={screenPts[screenPts.length - 1].y}
                    r="6"
                    fill="#38bdf8"
                  />
                )}
              </svg>

              <div className="pointer-events-none absolute right-4 top-4 w-40">
                <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wide text-white/45">
                  <span>Ink</span>
                  <span>
                    {Math.round(strokeLen)}/{MAX_STROKE_PX}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full transition-[width] ${
                      strokeLen >= MAX_STROKE_PX * 0.9
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                    }`}
                    style={{
                      width: `${Math.min(100, (strokeLen / MAX_STROKE_PX) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-5 z-20 text-center font-display text-3xl ${
                feedback.includes("MAKE") ? "text-gold-400" : "text-red-400"
              }`}
            >
              {feedback}
            </div>
          )}

          {phase === "draw" && (
            <p className="pointer-events-none absolute bottom-4 left-0 right-0 z-20 text-center text-sm text-white/70">
              Start on the ball and draw toward the goal. Ink has a max limit.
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

function CameraRig({
  spot,
  cameraRef,
  viewSizeRef,
}: {
  spot: KickSpot;
  cameraRef: React.MutableRefObject<THREE.Camera | null>;
  viewSizeRef: React.MutableRefObject<{ w: number; h: number }>;
}) {
  const { camera, size } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    cameraRef.current = camera;
    viewSizeRef.current = { w: size.width, h: size.height };
    look.set(spot.x * 0.3, 1.0, (spot.z + GOAL_Z) * 0.45);
    desired.set(spot.x * 0.5, 12, spot.z + 9);
    camera.position.lerp(desired, 0.07);
    camera.lookAt(look);
  });
  return null;
}

function Pitch() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 4]}>
      <planeGeometry args={[32, 36]} />
      <meshStandardMaterial color="#1b5e20" />
    </mesh>
  );
}

function Goal() {
  const postH = GOAL_H + 0.05;
  const postX = GOAL_HALF_W + 0.05;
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

function Wall({ spot }: { spot: KickSpot }) {
  const count = 5;
  const spacing = spot.wallW / (count - 1);
  return (
    <group position={[spot.wallX, 0, spot.wallZ]}>
      {Array.from({ length: count }).map((_, i) => {
        const x = -spot.wallW / 2 + i * spacing;
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, 0.55, 0]} castShadow>
              <capsuleGeometry args={[0.16, 0.55, 4, 8]} />
              <meshStandardMaterial color="#1d4ed8" />
            </mesh>
            <mesh position={[0, 1.25, 0]} castShadow>
              <sphereGeometry args={[0.15, 12, 12]} />
              <meshStandardMaterial color="#e8b896" />
            </mesh>
            <mesh position={[0, 0.95, 0.1]} castShadow>
              <boxGeometry args={[0.42, 0.55, 0.3]} />
              <meshStandardMaterial color="#1e40af" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Goalkeeper({
  ballPosRef,
  tracking,
  recenter,
}: {
  ballPosRef: React.MutableRefObject<THREE.Vector3>;
  tracking: boolean;
  recenter: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const maxX = GOAL_HALF_W - 0.45;
  const standX = useRef(0);
  const wasTracking = useRef(false);

  useFrame((_, dt) => {
    if (!group.current) return;

    if (!tracking) {
      if (wasTracking.current) {
        standX.current = THREE.MathUtils.clamp(group.current.position.x, -maxX, maxX);
        wasTracking.current = false;
      }
      // Result: stand at dive spot. Next draw: walk back to center.
      const targetX = recenter ? 0 : standX.current;
      group.current.position.x = THREE.MathUtils.damp(
        group.current.position.x,
        targetX,
        recenter ? 5 : 6,
        dt
      );
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, 0, 6, dt);
      group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, 0, 7, dt);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0, 7, dt);
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, 0, 7, dt);
      group.current.position.z = GOAL_Z + 0.25;
      if (recenter) standX.current = group.current.position.x;
      return;
    }

    wasTracking.current = true;
    const ball = ballPosRef.current;
    const span = Math.max(8, Math.abs(ball.z - GOAL_Z) + 2);
    const closeness = THREE.MathUtils.clamp(1 - (ball.z - GOAL_Z) / span, 0, 1);
    const commit = closeness * closeness;
    const settle = Math.pow(THREE.MathUtils.clamp((closeness - 0.5) / 0.5, 0, 1), 1.15);

    // Track the ball laterally but never leave the goal mouth
    const targetX = THREE.MathUtils.clamp(ball.x, -maxX, maxX);
    const targetY = THREE.MathUtils.clamp(ball.y * (0.55 + commit * 0.45), 0.4, 2.35);
    const bodyY = targetY - 1.05;
    const diveDir = Math.sign(targetX || 1);
    const tip = -diveDir;

    const follow = 4 + commit * 14;
    const diveX = THREE.MathUtils.damp(group.current.position.x, targetX, follow, dt);
    const diveY = THREE.MathUtils.damp(group.current.position.y, bodyY, follow * 0.9, dt);

    // Small dive lean only — clamp so he stays between the posts
    group.current.position.x = THREE.MathUtils.clamp(
      diveX + diveDir * settle * 0.28,
      -maxX,
      maxX
    );
    standX.current = group.current.position.x;
    group.current.position.y = Math.max(0.12, diveY * (1 - settle * 0.55));
    group.current.position.z = GOAL_Z + 0.25;
    group.current.rotation.z = THREE.MathUtils.damp(
      group.current.rotation.z,
      tip * (0.28 + settle * 0.85),
      follow,
      dt
    );
    group.current.rotation.y = THREE.MathUtils.damp(
      group.current.rotation.y,
      diveDir * 0.28 * settle,
      7,
      dt
    );
    group.current.rotation.x = THREE.MathUtils.damp(
      group.current.rotation.x,
      diveDir * 0.08 * settle,
      7,
      dt
    );
  });

  return (
    <group ref={group} position={[0, 0, GOAL_Z + 0.25]}>
      <mesh position={[-0.1, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.07, 0.3, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.1, 0.35, 0]} castShadow>
        <capsuleGeometry args={[0.07, 0.3, 4, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.3, 4, 10]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
      <mesh position={[-0.32, 1.0, 0]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
      <mesh position={[0.32, 1.0, 0]} castShadow>
        <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial color="#e8b896" />
      </mesh>
    </group>
  );
}

function StartRing({ spot }: { spot: KickSpot }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[spot.x, 0.04, spot.z]}>
      <ringGeometry args={[0.45, 0.58, 32]} />
      <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
    </mesh>
  );
}

function Ball({
  spot,
  flightPath,
  outcome,
  ballPosRef,
}: {
  spot: KickSpot;
  flightPath: THREE.Vector3[] | null;
  outcome: "make" | "miss" | "save";
  ballPosRef: React.MutableRefObject<THREE.Vector3>;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);
  const lengthsRef = useRef<number[]>([]);
  const totalLenRef = useRef(0);
  const bounceDir = useRef(new THREE.Vector3(0, 0, 1));
  const bounceDist = useRef(2.2);
  const savePos = useRef(new THREE.Vector3());
  const armed = useRef(false);

  useEffect(() => {
    tRef.current = 0;
    armed.current = false;
    if (!flightPath || flightPath.length < 2) {
      lengthsRef.current = [];
      totalLenRef.current = 0;
      return;
    }
    const lens = [0];
    let total = 0;
    for (let i = 1; i < flightPath.length; i++) {
      total += flightPath[i - 1].distanceTo(flightPath[i]);
      lens.push(total);
    }
    lengthsRef.current = lens;
    totalLenRef.current = total;
  }, [flightPath]);

  useFrame((_, dt) => {
    if (!mesh.current) return;
    if (flightPath && flightPath.length > 1 && totalLenRef.current > 0) {
      if (!armed.current) {
        armed.current = true;
        const ang = Math.PI * 0.5 + (Math.random() - 0.5) * 1.35;
        bounceDir.current.set(Math.cos(ang), 0, Math.sin(ang));
        bounceDist.current = 1.7 + Math.random() * 1.5;
        const idx = Math.floor(flightPath.length * 0.82);
        savePos.current.copy(flightPath[Math.min(idx, flightPath.length - 1)]);
      }

      const saved = outcome === "save";
      // Misses run the full extended path; makes stop near the end (in net)
      const hitAt = saved ? 0.72 : 1;
      const endCap = outcome === "make" ? 0.92 : 1;
      const speed = Math.max(12, totalLenRef.current * (outcome === "miss" ? 0.72 : 0.9));
      const rate = saved
        ? (speed / totalLenRef.current) * 0.85
        : (speed / totalLenRef.current) * (outcome === "miss" ? 0.7 : 1);
      tRef.current = Math.min(endCap, tRef.current + dt * rate);
      const t = tRef.current;

      if (!saved || t <= hitAt) {
        const u = saved ? Math.min(1, t / hitAt) : t / endCap;
        const dist = u * totalLenRef.current * (saved ? 0.88 : 1);
        const lens = lengthsRef.current;
        let i1 = 1;
        while (i1 < lens.length - 1 && lens[i1] < dist) i1 += 1;
        const i0 = i1 - 1;
        const seg = lens[i1] - lens[i0] || 1;
        const lt = (dist - lens[i0]) / seg;
        const a = flightPath[i0];
        const b = flightPath[i1];
        const x = a.x + (b.x - a.x) * lt;
        const y = a.y + (b.y - a.y) * lt;
        const z = a.z + (b.z - a.z) * lt;
        mesh.current.position.set(x, y, z);
        ballPosRef.current.set(x, y, z);
        if (saved && t >= hitAt * 0.98) {
          savePos.current.set(x, y, z);
        }
      } else {
        const b = (t - hitAt) / (1 - hitAt);
        const ease = 1 - Math.pow(1 - Math.min(1, b), 2);
        const x = savePos.current.x + bounceDir.current.x * bounceDist.current * ease;
        const z = savePos.current.z + bounceDir.current.z * bounceDist.current * ease;
        const y =
          savePos.current.y * (1 - ease * 0.65) + Math.sin(Math.min(1, b) * Math.PI) * 0.5;
        mesh.current.position.set(x, Math.max(0.2, y), z);
        ballPosRef.current.set(x, Math.max(0.2, y), z);
      }
      mesh.current.rotation.x += dt * 12;
      mesh.current.rotation.y += dt * 4;
      return;
    }
    tRef.current = 0;
    armed.current = false;
    mesh.current.position.set(spot.x, BALL_RADIUS, spot.z);
    ballPosRef.current.set(spot.x, BALL_RADIUS, spot.z);
  });

  return (
    <SoccerBall ref={mesh} radius={BALL_RADIUS} position={[spot.x, BALL_RADIUS, spot.z]} />
  );
}

function FlightGhost({ path }: { path: THREE.Vector3[] | null }) {
  const obj = useMemo(() => {
    if (!path || path.length < 2) return null;
    const geo = new THREE.BufferGeometry().setFromPoints(path);
    return new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.7,
      })
    );
  }, [path]);

  useEffect(() => {
    return () => {
      if (!obj) return;
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    };
  }, [obj]);

  if (!obj) return null;
  return <primitive object={obj} />;
}