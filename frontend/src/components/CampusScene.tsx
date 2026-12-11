import { ContactShadows, Html, OrbitControls, Sparkles } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useReducedMotion } from "motion/react";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { Verdict } from "../types";
import { VERDICT_COLOR } from "./ScoreParts";

/**
 * "Terrain of talent": the search area as a terraced topographic model, like the contour
 * lines used across the app. Your office stands on the summit; every campus is a block
 * with a glowing beam as tall as its match score, and applicants stream from each campus
 * to your office, more of them for stronger matches. Positions are real distances (km).
 */

export interface SceneCampus {
  key: string | number;
  name: string;
  x: number; // km east of the centre
  z: number; // km south of the centre
  score: number;
  verdict: Verdict;
}

interface Props {
  campuses: SceneCampus[];
  radiusKm: number;
  activeKey?: string | number | null;
  onSelect?: (key: string | number) => void;
  /** How many of the best campuses get a floating label. */
  labels?: number;
  className?: string;
  /** Page colour behind the model, so the post-processing pass blends into the page. */
  background?: string;
}

const WORLD = 6.2; // the search radius in scene units
const ISLAND = 7.7; // outer edge of the terrain
const LEVELS = 8;
const STEP = 0.13; // height of one terrace
const BEAM_MAX = 3.6;
const HQ = new THREE.Vector3(0, LEVELS * STEP + 0.9, 0);
const CAMERA: [number, number, number] = [12.9, 10.3, 12.9];

// Shared waves so every terrace bends the same way, like real terrain
const WAVES = [
  { k: 2, phase: 0.7, amp: 0.07 },
  { k: 3, phase: 2.1, amp: 0.05 },
  { k: 5, phase: 4.0, amp: 0.025 },
];
const wobble = (a: number, level: number) =>
  1 + WAVES.reduce((s, w) => s + w.amp * Math.sin(w.k * a + w.phase + level * 0.18 * w.k), 0);
const levelRadius = (level: number) => ISLAND * (1 - level / (LEVELS + 1.4));

/** Height of the terrain at a point: the top of the highest terrace that contains it. */
function groundAt(x: number, z: number) {
  const a = Math.atan2(z, x);
  const d = Math.hypot(x, z);
  let top = 0;
  for (let l = 0; l < LEVELS; l++) if (d < levelRadius(l) * wobble(a, l)) top = (l + 1) * STEP;
  return top;
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** Glowing colour for bloom: brighter than 1 so only lit parts bloom. */
const glow = (hex: string, k = 2.4) => new THREE.Color(hex).multiplyScalar(k);

function Terrain() {
  const plates = useMemo(() => Array.from({ length: LEVELS }, (_, l) => {
    const shape = new THREE.Shape();
    const pts: THREE.Vector3[] = [];
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = levelRadius(l) * wobble(a, l);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      pts.push(new THREE.Vector3(x, (l + 1) * STEP + 0.004, -y));
    }
    const depth = (l + 1) * STEP + 0.6;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -0.6, 0);
    const t = l / (LEVELS - 1);
    const top = new THREE.Color("#d3deee").lerp(new THREE.Color("#ffffff"), t);
    const side = new THREE.Color("#8fa2bd").lerp(new THREE.Color("#c4d0e0"), t);
    return { geo, top, side, line: new THREE.BufferGeometry().setFromPoints(pts) };
  }), []);
  useLayoutEffect(() => () => plates.forEach((p) => { p.geo.dispose(); p.line.dispose(); }), [plates]);

  return (
    <group>
      {plates.map((p, l) => (
        <group key={l}>
          <mesh geometry={p.geo} castShadow receiveShadow>
            <meshStandardMaterial attach="material-0" color={p.top} roughness={0.95} />
            <meshStandardMaterial attach="material-1" color={p.side} roughness={0.9} />
          </mesh>
          <lineLoop geometry={p.line}>
            <lineBasicMaterial color="#2445a8" transparent opacity={0.28 + l * 0.04} />
          </lineLoop>
        </group>
      ))}
    </group>
  );
}

function Trees({ avoid, scale }: { avoid: SceneCampus[]; scale: number }) {
  const trees = useMemo(() => {
    const r = rng(11);
    const out: { p: [number, number, number]; s: number; tone: string }[] = [];
    let guard = 0;
    while (out.length < 46 && guard++ < 3000) {
      const a = r() * Math.PI * 2;
      const d = 1.6 + r() * (ISLAND - 2.2);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (d > levelRadius(0) * wobble(Math.atan2(z, x), 0) - 0.35) continue;
      if (avoid.some((c) => Math.hypot(c.x * scale - x, c.z * scale - z) < 1.0)) continue;
      out.push({ p: [x, groundAt(x, z), z], s: 0.7 + r() * 0.5, tone: r() > 0.5 ? "#6aa77a" : "#4f8f63" });
    }
    return out;
  }, [avoid, scale]);
  return (
    <>
      {trees.map((t, i) => (
        <group key={i} position={t.p} scale={t.s}>
          <mesh castShadow position-y={0.1}>
            <cylinderGeometry args={[0.03, 0.045, 0.2, 5]} />
            <meshStandardMaterial color="#7d6248" />
          </mesh>
          <mesh castShadow position-y={0.36}>
            <coneGeometry args={[0.2, 0.46, 6]} />
            <meshStandardMaterial color={t.tone} flatShading />
          </mesh>
        </group>
      ))}
    </>
  );
}

const easeOutBack = (t: number) => 1 + 2.5 * Math.pow(t - 1, 3) + 1.5 * Math.pow(t - 1, 2);

function Campus({ c, index, scale, active, showLabel, onSelect, still }: {
  c: SceneCampus; index: number; scale: number; active: boolean; showLabel: boolean;
  onSelect?: (key: string | number) => void; still: boolean;
}) {
  const x = c.x * scale;
  const z = c.z * scale;
  const ground = groundAt(x, z);
  const building = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const born = useRef<number | null>(null);
  const height = useRef(0);
  const hex = VERDICT_COLOR[c.verdict];
  const target = c.verdict === "NO_PIPELINE" ? 0.05 : (c.score / 100) * BEAM_MAX;
  const tall = 0.42 + (index % 3) * 0.16;
  const blocks = useMemo(() => {
    const r = rng(index * 97 + 13);
    return [
      { p: [0, tall / 2, 0], s: [0.62, tall, 0.46] },
      { p: [0.46, tall * 0.32, 0.12], s: [0.3, tall * 0.64, 0.42] },
      { p: [-0.42, tall * 0.25, -0.1], s: [0.26, tall * 0.5, 0.34 + r() * 0.1] },
    ] as { p: [number, number, number]; s: [number, number, number] }[];
  }, [index, tall]);

  useFrame(({ clock }, delta) => {
    if (born.current === null) born.current = clock.elapsedTime + 0.9 + index * 0.11;
    const t = Math.min(1, Math.max(0, (clock.elapsedTime - born.current) / 0.75));
    if (building.current) building.current.scale.y = still ? 1 : Math.max(0.001, easeOutBack(t));
    const ready = still || t >= 1;
    height.current = still ? target : height.current + ((ready ? target : 0) - height.current) * Math.min(1, delta * 3.2);
    const h = Math.max(0.001, height.current);
    if (beam.current) {
      beam.current.scale.y = h;
      beam.current.position.y = tall + h / 2;
    }
    if (orb.current) {
      orb.current.position.y = tall + h + 0.12 + (still ? 0 : Math.sin(clock.elapsedTime * 2 + index) * 0.04);
    }
    if (halo.current) {
      const pulse = still ? 0 : (Math.sin(clock.elapsedTime * 2.4 + index) + 1) / 2;
      halo.current.scale.setScalar(active ? 1.4 + pulse * 0.3 : 1 + pulse * 0.12);
      (halo.current.material as THREE.MeshBasicMaterial).opacity = active ? 0.7 : 0.3;
    }
  });

  return (
    <group position={[x, ground, z]}
      onClick={(e) => { e.stopPropagation(); onSelect?.(c.key); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = onSelect ? "pointer" : ""; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh ref={halo} rotation-x={-Math.PI / 2} position-y={0.01}>
        <ringGeometry args={[0.5, 0.66, 48]} />
        <meshBasicMaterial color={glow(hex, 1.6)} transparent opacity={0.3} toneMapped={false} />
      </mesh>
      <group ref={building}>
        {blocks.map((b, i) => (
          <mesh key={i} castShadow receiveShadow position={b.p}>
            <boxGeometry args={b.s} />
            <meshStandardMaterial color={i === 0 ? "#ffffff" : "#eef2f7"} roughness={0.55} metalness={0.05} />
          </mesh>
        ))}
        {/* a strip of lit windows in the campus colour */}
        <mesh position={[0, tall * 0.62, 0.232]}>
          <planeGeometry args={[0.5, 0.06]} />
          <meshBasicMaterial color={glow(hex, 1.4)} toneMapped={false} />
        </mesh>
      </group>
      <group ref={beam}>
        <mesh>
          <cylinderGeometry args={[0.16, 0.16, 1, 24, 1, true]} />
          <meshBasicMaterial color={hex} transparent opacity={active ? 0.38 : 0.24} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.05, 0.05, 1, 12]} />
          <meshBasicMaterial color={glow(hex, active ? 3.2 : 2.2)} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={orb}>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshBasicMaterial color={glow(hex, 3)} toneMapped={false} />
      </mesh>
      {/* Always mounted (toggled with opacity) so labels fade instead of popping */}
      <Html position={[0, tall + target + 0.62, 0]} center distanceFactor={14} zIndexRange={[20, 0]}
        style={{ pointerEvents: "none", opacity: showLabel || active ? 1 : 0, transition: "opacity 300ms" }}>
        <div className="rounded-lg border border-white/70 bg-surface/90 px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg backdrop-blur">
          <div className="font-display text-[22px] leading-none font-bold" style={{ color: hex }}>{c.score}</div>
          <div className="mt-0.5 max-w-[170px] truncate text-[11px] font-semibold text-ink">{c.name}</div>
        </div>
      </Html>
    </group>
  );
}

/** Applicants: glowing particles flowing along arcs from each campus to your office. */
function Applicants({ campuses, scale, still }: { campuses: SceneCampus[]; scale: number; still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tracks = useMemo(() => {
    const out: { curve: THREE.QuadraticBezierCurve3; offset: number; speed: number; color: THREE.Color }[] = [];
    campuses.forEach((c, ci) => {
      if (c.verdict === "NO_PIPELINE") return;
      const x = c.x * scale;
      const z = c.z * scale;
      const from = new THREE.Vector3(x, groundAt(x, z) + 0.5, z);
      const lift = 1.4 + Math.hypot(x, z) * 0.22;
      const mid = from.clone().add(HQ).multiplyScalar(0.5).setY(Math.max(from.y, HQ.y) + lift);
      const curve = new THREE.QuadraticBezierCurve3(from, mid, HQ);
      const n = Math.max(2, Math.round(c.score / 14));
      for (let i = 0; i < n; i++) {
        out.push({ curve, offset: (i / n) + ci * 0.137, speed: 0.12 + (c.score / 100) * 0.1, color: glow(VERDICT_COLOR[c.verdict], 2.6) });
      }
    });
    return out;
  }, [campuses, scale]);

  const tmp = useMemo(() => new THREE.Object3D(), []);
  const point = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    tracks.forEach((t, i) => m.setColorAt(i, t.color));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tracks]);

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const time = clock.elapsedTime;
    tracks.forEach((t, i) => {
      // Wait for the beams to rise before the first applicants set off
      const p = still ? t.offset % 1 : ((Math.max(0, time - 2.2) * t.speed + t.offset) % 1);
      t.curve.getPoint(p, point);
      const fade = Math.sin(Math.PI * p); // small at both ends
      tmp.position.copy(point);
      tmp.scale.setScalar(time < 2.2 && !still ? 0.0001 : 0.35 + fade * 0.75);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  if (tracks.length === 0) return null;
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, tracks.length]} frustumCulled={false}>
      <sphereGeometry args={[0.055, 10, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** Your office on the summit, with rings pulsing out over the search radius. */
function Office({ still }: { still: boolean }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const crown = useRef<THREE.Mesh>(null);
  const top = LEVELS * STEP;
  useFrame(({ clock }) => {
    rings.current.forEach((m, i) => {
      if (!m) return;
      const t = still ? 0.6 : ((clock.elapsedTime * 0.3 + i / 3) % 1);
      m.scale.setScalar(0.2 + t * WORLD);
      (m.material as THREE.MeshBasicMaterial).opacity = still ? 0 : 0.5 * (1 - t);
    });
    if (crown.current && !still) crown.current.rotation.y = clock.elapsedTime * 0.8;
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} rotation-x={-Math.PI / 2} position-y={top + 0.02}>
          <ringGeometry args={[0.97, 1, 96]} />
          <meshBasicMaterial color={glow("#f0a202", 1.8)} transparent opacity={0.4} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh castShadow position-y={top + 0.45}>
        <cylinderGeometry args={[0.32, 0.4, 0.9, 6]} />
        <meshStandardMaterial color="#14202e" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh ref={crown} position-y={top + 0.98}>
        <torusGeometry args={[0.34, 0.035, 12, 48]} />
        <meshBasicMaterial color={glow("#f0a202", 2.8)} toneMapped={false} />
      </mesh>
      <mesh position-y={HQ.y}>
        <octahedronGeometry args={[0.2, 0]} />
        <meshBasicMaterial color={glow("#f0a202", 3.2)} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Dashed ring at the search radius, draped over the terraces. */
function RadiusRing({ radius }: { radius: number }) {
  const dashes = useMemo(() => Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    return { p: [x, groundAt(x, z) + 0.02, z] as [number, number, number], r: -a };
  }), [radius]);
  return (
    <>
      {dashes.map((d, i) => (
        <mesh key={i} position={d.p} rotation-y={d.r}>
          <boxGeometry args={[0.05, 0.02, 0.26]} />
          <meshBasicMaterial color="#14202e" />
        </mesh>
      ))}
    </>
  );
}

/** Camera swoops in from high above, then hands over to the orbit controls. */
function Intro({ controls, still }: { controls: RefObject<OrbitControlsImpl | null>; still: boolean }) {
  const { camera } = useThree();
  const start = useRef<number | null>(null);
  const from = useMemo(() => new THREE.Vector3(3, 26, 22), []);
  const to = useMemo(() => new THREE.Vector3(...CAMERA), []);
  useFrame(({ clock }) => {
    const c = controls.current;
    if (still) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - start.current) / 2.4);
    if (t >= 1) {
      if (c && !c.enabled) { c.enabled = true; c.update(); }
      return;
    }
    if (c) c.enabled = false;
    const e = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(from, to, e);
    camera.lookAt(0, 0.6, 0);
  });
  return null;
}

function Scene({ campuses, radiusKm, activeKey, onSelect, labels = 3, background = "#f4f6f8" }: Props) {
  const still = useReducedMotion() ?? false;
  const controls = useRef<OrbitControlsImpl | null>(null);
  const farthest = Math.max(radiusKm, ...campuses.map((c) => Math.hypot(c.x, c.z)));
  const scale = WORLD / farthest;
  const ranked = [...campuses].sort((a, b) => b.score - a.score);
  const labelled = new Set(ranked.slice(0, labels).map((c) => c.key));

  return (
    <>
      <color attach="background" args={[background]} />
      <fog attach="fog" args={[background, 30, 60]} />
      <hemisphereLight args={["#ffffff", "#b9c6d8", 1.15]} />
      <directionalLight position={[9, 15, 5]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10}
        shadow-camera-bottom={-10} />
      <directionalLight position={[-8, 6, -10]} intensity={0.35} color="#9fb4e8" />

      <Terrain />
      <RadiusRing radius={WORLD * (radiusKm / farthest)} />
      <Office still={still} />
      <Trees avoid={campuses} scale={scale} />
      {campuses.map((c, i) => (
        <Campus key={c.key} c={c} index={i} scale={scale} active={c.key === activeKey}
          showLabel={labelled.has(c.key)} onSelect={onSelect} still={still} />
      ))}
      <Applicants campuses={campuses} scale={scale} still={still} />
      {!still && <Sparkles count={70} scale={[15, 5, 15]} position={[0, 2.8, 0]} size={2.2} speed={0.25} opacity={0.55} color="#5b7be6" />}
      <ContactShadows position={[0, -0.61, 0]} scale={22} blur={2.6} opacity={0.35} far={4} />

      <OrbitControls ref={controls} enablePan={false} enableZoom={false} autoRotate={!still} autoRotateSpeed={0.5}
        minPolarAngle={0.5} maxPolarAngle={1.12} target={[0, 0.6, 0]} />
      <Intro controls={controls} still={still} />

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.85} luminanceThreshold={1} luminanceSmoothing={0.15} radius={0.7} />
        <Vignette offset={0.35} darkness={0.18} />
      </EffectComposer>
    </>
  );
}

export default function CampusScene(props: Props) {
  return (
    <div className={props.className} aria-label="3D map of campuses around the search centre. Taller beams mean a higher match score."
      role="img">
      <Canvas shadows dpr={[1, 2]} camera={{ position: CAMERA, fov: 36 }}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        fallback={<p className="p-6 text-sm text-muted">3D view needs WebGL, which this browser has turned off.</p>}>
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
