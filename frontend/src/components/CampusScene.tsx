import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { Verdict } from "../types";

/**
 * A small 3D city: the search centre in the middle, the search radius as a ring,
 * and every campus as a building with a beam whose height is its match score.
 * Positions are real distances (km) from the city centre.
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
}

export const VERDICT_COLOR: Record<Verdict, string> = {
  STRONG: "#148f77",
  GOOD: "#2445a8",
  FAIR: "#8a97a8",
  WEAK: "#8a97a8",
  OFFER_BELOW_MARKET: "#c8492f",
  NO_PIPELINE: "#c3cad4",
};

const WORLD = 6.2; // the search radius in scene units
const BEAM_MAX = 3.4;

// Deterministic pseudo-random numbers so trees don't jump around between renders.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function useWindowTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f4f6f8";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#6f86b8";
    for (let y = 6; y < 60; y += 14) for (let x = 5; x < 60; x += 11) g.fillRect(x, y, 6, 8);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

const easeOutBack = (t: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function Campus({ c, index, scale, active, showLabel, onSelect, still }: {
  c: SceneCampus; index: number; scale: number; active: boolean; showLabel: boolean;
  onSelect?: (key: string | number) => void; still: boolean;
}) {
  const building = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  const cap = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const born = useRef<number | null>(null);
  const height = useRef(0);
  const windows = useWindowTexture();
  const color = VERDICT_COLOR[c.verdict];
  const target = c.verdict === "NO_PIPELINE" ? 0.05 : (c.score / 100) * BEAM_MAX;
  const tall = 0.55 + (index % 3) * 0.22;

  useFrame(({ clock }, delta) => {
    if (born.current === null) born.current = clock.elapsedTime + index * 0.12;
    const t = Math.min(1, Math.max(0, (clock.elapsedTime - born.current) / 0.7));
    if (building.current) building.current.scale.y = still ? 1 : Math.max(0.001, easeOutBack(t));
    // Beams ease towards their score, so changing the search animates them.
    const ready = still || t >= 1;
    height.current = still ? target : height.current + ((ready ? target : 0) - height.current) * Math.min(1, delta * 4);
    const h = Math.max(0.001, height.current);
    if (beam.current) {
      beam.current.scale.y = h;
      beam.current.position.y = tall + h / 2;
    }
    if (cap.current) cap.current.position.y = tall + h + 0.08;
    if (halo.current) {
      const pulse = still ? 0 : (Math.sin(clock.elapsedTime * 2.4 + index) + 1) / 2;
      halo.current.scale.setScalar(active ? 1.35 + pulse * 0.25 : 1 + pulse * 0.08);
      (halo.current.material as THREE.MeshBasicMaterial).opacity = active ? 0.55 : 0.22;
    }
  });

  return (
    <group position={[c.x * scale, 0, c.z * scale]}
      onClick={(e) => { e.stopPropagation(); onSelect?.(c.key); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = onSelect ? "pointer" : ""; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh ref={halo} rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[0.62, 0.78, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.22} />
      </mesh>
      <group ref={building}>
        <mesh castShadow receiveShadow position={[0, tall / 2, 0]}>
          <boxGeometry args={[0.9, tall, 0.62]} />
          <meshStandardMaterial map={windows} roughness={0.8} />
        </mesh>
        <mesh castShadow position={[0, tall + 0.03, 0]}>
          <boxGeometry args={[0.96, 0.06, 0.68]} />
          <meshStandardMaterial color="#dfe4ea" />
        </mesh>
        <mesh castShadow position={[0.62, 0.22, 0.05]}>
          <boxGeometry args={[0.34, 0.44, 0.5]} />
          <meshStandardMaterial map={windows} roughness={0.8} />
        </mesh>
      </group>
      <mesh ref={beam} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 1, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.55 : 0.25} roughness={0.4} />
      </mesh>
      <mesh ref={cap}>
        <sphereGeometry args={[0.17, 20, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
      {(showLabel || active) && (
        <Html position={[0, tall + target + 0.55, 0]} center distanceFactor={14} zIndexRange={[20, 0]}
          style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-md border border-line bg-surface/95 px-2.5 py-1.5 text-center shadow-sm">
            <div className="font-display text-[22px] leading-none font-bold" style={{ color }}>{c.score}</div>
            <div className="mt-0.5 max-w-[170px] truncate text-[11px] font-semibold text-ink">{c.name}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

function Ripples({ still }: { still: boolean }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    rings.current.forEach((m, i) => {
      if (!m) return;
      const t = still ? 0.6 : ((clock.elapsedTime * 0.35 + i / 3) % 1);
      m.scale.setScalar(0.05 + t * WORLD);
      (m.material as THREE.MeshBasicMaterial).opacity = still ? 0 : 0.35 * (1 - t);
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} rotation-x={-Math.PI / 2} position-y={0.015}>
          <ringGeometry args={[0.96, 1, 64]} />
          <meshBasicMaterial color="#2445a8" transparent opacity={0.3} />
        </mesh>
      ))}
    </>
  );
}

function Cars({ still }: { still: boolean }) {
  const cars = useRef<(THREE.Mesh | null)[]>([]);
  const lanes = [
    { axis: "x", offset: 0.22, speed: 0.9, color: "#f0a202" },
    { axis: "x", offset: -0.22, speed: -0.7, color: "#2445a8" },
    { axis: "z", offset: 0.22, speed: 0.8, color: "#c8492f" },
    { axis: "z", offset: -0.22, speed: -1.0, color: "#ffffff" },
  ];
  useFrame(({ clock }) => {
    cars.current.forEach((m, i) => {
      if (!m) return;
      const l = lanes[i];
      const span = 15;
      const p = (((clock.elapsedTime * l.speed + i * 3.7) % span) + span) % span - span / 2;
      const pos = still ? i * 1.5 - 3 : p;
      if (l.axis === "x") m.position.set(pos, 0.12, l.offset);
      else m.position.set(l.offset, 0.12, pos);
    });
  });
  return (
    <>
      {lanes.map((l, i) => (
        <mesh key={i} ref={(m) => { cars.current[i] = m; }} castShadow
          rotation-y={l.axis === "z" ? Math.PI / 2 : 0}>
          <boxGeometry args={[0.42, 0.16, 0.22]} />
          <meshStandardMaterial color={l.color} />
        </mesh>
      ))}
    </>
  );
}

function Trees({ avoid, scale }: { avoid: SceneCampus[]; scale: number }) {
  const positions = useMemo(() => {
    const r = rng(7);
    const out: [number, number, number][] = [];
    let guard = 0;
    while (out.length < 70 && guard++ < 2000) {
      const x = (r() - 0.5) * 15;
      const z = (r() - 0.5) * 15;
      if (Math.abs(x) < 0.6 || Math.abs(z) < 0.6) continue; // roads
      if (avoid.some((c) => Math.hypot(c.x * scale - x, c.z * scale - z) < 1.1)) continue;
      out.push([x, 0, z]);
    }
    return out;
  }, [avoid, scale]);
  return (
    <>
      {positions.map((p, i) => (
        <group key={i} position={p} scale={0.75 + (i % 4) * 0.12}>
          <mesh castShadow position-y={0.12}>
            <cylinderGeometry args={[0.035, 0.05, 0.24, 6]} />
            <meshStandardMaterial color="#8b6b4a" />
          </mesh>
          <mesh castShadow position-y={0.42}>
            <icosahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color={i % 3 ? "#5e9e6e" : "#7bb07f"} flatShading />
          </mesh>
        </group>
      ))}
    </>
  );
}

function City({ campuses, radiusKm, activeKey, onSelect, labels = 3 }: Props) {
  const still = useReducedMotion() ?? false;
  const farthest = Math.max(radiusKm, ...campuses.map((c) => Math.hypot(c.x, c.z)));
  const scale = WORLD / farthest;
  const ranked = [...campuses].sort((a, b) => b.score - a.score);
  const labelled = new Set(ranked.slice(0, labels).map((c) => c.key));

  const dashes = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      out.push([Math.cos(a) * WORLD * (radiusKm / farthest), Math.sin(a) * WORLD * (radiusKm / farthest), -a]);
    }
    return out;
  }, [radiusKm, farthest]);

  return (
    <>
      <hemisphereLight args={["#ffffff", "#c9d3df", 1.1]} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />

      {/* base slab */}
      <RoundedBox args={[16, 0.5, 16]} radius={0.25} position={[0, -0.26, 0]} receiveShadow>
        <meshStandardMaterial color="#eef1f5" />
      </RoundedBox>
      <RoundedBox args={[16.3, 0.4, 16.3]} radius={0.2} position={[0, -0.52, 0]}>
        <meshStandardMaterial color="#cfd6df" />
      </RoundedBox>

      {/* parks */}
      {[[-4.5, -4.2, 3.2, 2.6], [4.6, 4.4, 2.8, 3.2], [-4.2, 4.8, 2.4, 2], [4.8, -4.6, 2.6, 2.2]].map(([x, z, w, d], i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0.004, z]} receiveShadow>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color="#d9e8dc" />
        </mesh>
      ))}

      {/* main roads */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.008} receiveShadow>
        <planeGeometry args={[15.6, 0.8]} />
        <meshStandardMaterial color="#5b6778" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2} position-y={0.009} receiveShadow>
        <planeGeometry args={[15.6, 0.8]} />
        <meshStandardMaterial color="#5b6778" />
      </mesh>

      {/* search radius */}
      {dashes.map(([x, z, a], i) => (
        <mesh key={i} position={[x, 0.03, z]} rotation-y={a}>
          <boxGeometry args={[0.06, 0.02, 0.32]} />
          <meshBasicMaterial color="#14202e" />
        </mesh>
      ))}
      <Ripples still={still} />

      {/* city centre */}
      <mesh castShadow position-y={0.5}>
        <coneGeometry args={[0.2, 1, 4]} />
        <meshStandardMaterial color="#14202e" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.45, 32]} />
        <meshBasicMaterial color="#f0a202" />
      </mesh>

      <Trees avoid={campuses} scale={scale} />
      <Cars still={still} />

      {campuses.map((c, i) => (
        <Campus key={c.key} c={c} index={i} scale={scale} active={c.key === activeKey}
          showLabel={labelled.has(c.key)} onSelect={onSelect} still={still} />
      ))}

      <OrbitControls enablePan={false} enableZoom={false} autoRotate={!still} autoRotateSpeed={0.55}
        minPolarAngle={0.55} maxPolarAngle={1.1} target={[0, 0.6, 0]} />
    </>
  );
}

export default function CampusScene(props: Props) {
  return (
    <div className={props.className} aria-label="3D map of campuses around the search centre. Taller beams mean a higher match score."
      role="img">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [12.5, 10.5, 12.5], fov: 34 }}
        fallback={<p className="p-6 text-sm text-muted">3D view needs WebGL, which this browser has turned off.</p>}>
        <City {...props} />
      </Canvas>
    </div>
  );
}
