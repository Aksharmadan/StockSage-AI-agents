"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { subscribeActivity, subscribeBurst } from "@/lib/store";

type Theme = "dark" | "light";

const NETWORK = 170;
const NEBULA = 60;
const STREAKS = 90;
const LINK_DIST = 2.2;
const MAX_SEGMENTS = 1200;

const PALETTE = {
  dark: { particle: new THREE.Color("#00c8ff"), hub: new THREE.Color("#6d28d9"), auroraA: new THREE.Color("#00a0d8"), auroraB: new THREE.Color("#6d28d9"), auroraAlpha: 0.5, particleOpacity: 0.6 },
  light: { particle: new THREE.Color("#1f6fb0"), hub: new THREE.Color("#5b21b6"), auroraA: new THREE.Color("#9fc8ec"), auroraB: new THREE.Color("#c9b8ec"), auroraAlpha: 0.25, particleOpacity: 0.35 },
};

// 5 cluster hubs the network particles gently gravitate toward.
const HUBS = [
  [-5, 2.5, 0], [5, -2, -1], [0, 0, 1], [-4, -3, -1], [4.5, 3, 0.5],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

// ---- Aurora shader plane -------------------------------------------------
const AURORA_VERT = `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`;
const AURORA_FRAG = `
  uniform float uTime; uniform float uActivity; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uAlpha;
  varying vec2 vUv;
  void main(){
    float t = uTime * (0.12 + uActivity*0.30);
    float wave = sin(vUv.x*3.0 + t)*0.10 + sin(vUv.x*7.0 - t*1.3)*0.05;
    float band  = smoothstep(0.0,0.5, 1.0 - abs(vUv.y-0.55-wave)*2.2);
    float band2 = smoothstep(0.0,0.4, 1.0 - abs(vUv.y-0.35-wave*0.7)*3.0);
    vec3 col = mix(uColorA, uColorB, clamp(vUv.x + 0.25*sin(t), 0.0, 1.0));
    float a = (band*0.6 + band2*0.4) * uAlpha * (0.55 + uActivity*0.6);
    a *= smoothstep(0.0,0.2,vUv.x) * smoothstep(1.0,0.8,vUv.x);
    a *= smoothstep(0.0,0.15,vUv.y) * smoothstep(1.0,0.85,vUv.y);
    gl_FragColor = vec4(col, a);
  }
`;

function Aurora({ theme, activity }: { theme: Theme; activity: React.MutableRefObject<number> }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const p = PALETTE[theme];
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uActivity: { value: 0 },
      uColorA: { value: p.auroraA.clone() }, uColorB: { value: p.auroraB.clone() }, uAlpha: { value: p.auroraAlpha },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme]
  );
  useFrame((_, dt) => {
    if (!mat.current) return;
    mat.current.uniforms.uTime.value += dt;
    mat.current.uniforms.uActivity.value += (activity.current - mat.current.uniforms.uActivity.value) * 0.05;
  });
  return (
    <mesh position={[0, 0, -7]}>
      <planeGeometry args={[34, 20]} />
      <shaderMaterial
        ref={mat}
        vertexShader={AURORA_VERT}
        fragmentShader={AURORA_FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

// ---- Layer 1: slow nebula ------------------------------------------------
function Nebula({ theme }: { theme: Theme }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const a = new Float32Array(NEBULA * 3);
    for (let i = 0; i < NEBULA; i++) {
      a[i * 3] = (Math.random() - 0.5) * 22;
      a[i * 3 + 1] = (Math.random() - 0.5) * 14;
      a[i * 3 + 2] = -4 - Math.random() * 3;
    }
    return a;
  }, []);
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.z += dt * 0.01; });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={NEBULA} />
      </bufferGeometry>
      <pointsMaterial color={PALETTE[theme].particle} size={0.5} transparent opacity={theme === "dark" ? 0.12 : 0.08} sizeAttenuation depthWrite={false} />
    </points>
  );
}

// ---- Layer 3: ticker-tape streaks ---------------------------------------
function Streaks({ theme }: { theme: Theme }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(STREAKS * 3);
    const speeds = new Float32Array(STREAKS);
    for (let i = 0; i < STREAKS; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 2] = 2 + Math.random() * 2;
      speeds[i] = 0.04 + Math.random() * 0.12;
    }
    return { positions, speeds };
  }, []);
  useFrame(() => {
    if (!ref.current) return;
    const pos = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < STREAKS; i++) {
      pos[i * 3] += speeds[i];
      if (pos[i * 3] > 9) pos[i * 3] = -9;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={STREAKS} />
      </bufferGeometry>
      <pointsMaterial color={PALETTE[theme].particle} size={0.035} transparent opacity={theme === "dark" ? 0.5 : 0.3} sizeAttenuation depthWrite={false} />
    </points>
  );
}

// ---- Layer 2: network with hub gravity -----------------------------------
function Network({ theme, activity, reduced }: { theme: Theme; activity: React.MutableRefObject<number>; reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const linesRef = useRef<THREE.LineSegments>(null);
  const pointer = useRef({ x: 0, y: 0 });

  const { positions, velocities, linePositions } = useMemo(() => {
    const positions = new Float32Array(NETWORK * 3);
    const velocities = new Float32Array(NETWORK * 3);
    for (let i = 0; i < NETWORK; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
      velocities[i * 3] = (Math.random() - 0.5) * 0.004;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.004;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.004;
    }
    return { positions, velocities, linePositions: new Float32Array(MAX_SEGMENTS * 2 * 3) };
  }, []);

  useEffect(() => {
    const unsub = subscribeBurst(() => {
      for (let i = 0; i < NETWORK; i++) {
        const ix = i * 3;
        const dx = positions[ix], dy = positions[ix + 1];
        const len = Math.hypot(dx, dy) || 1;
        velocities[ix] += (dx / len) * 0.14;
        velocities[ix + 1] += (dy / len) * 0.14;
      }
    });
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove);
    return () => { unsub(); window.removeEventListener("pointermove", onMove); };
  }, [positions, velocities]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const act = activity.current;
    g.rotation.y += delta * (0.04 + act * 0.12);
    g.rotation.x += (pointer.current.y * 0.25 - g.rotation.x) * 0.02;
    g.rotation.z += (pointer.current.x * 0.12 - g.rotation.z) * 0.02;
    if (reduced) return;

    const pos = positions;
    for (let i = 0; i < NETWORK; i++) {
      const ix = i * 3;
      // gentle pull toward nearest hub → forms clusters
      let nearest = HUBS[0]; let best = Infinity;
      for (const h of HUBS) {
        const d = (h.x - pos[ix]) ** 2 + (h.y - pos[ix + 1]) ** 2 + (h.z - pos[ix + 2]) ** 2;
        if (d < best) { best = d; nearest = h; }
      }
      velocities[ix] += (nearest.x - pos[ix]) * 0.00008;
      velocities[ix + 1] += (nearest.y - pos[ix + 1]) * 0.00008;
      velocities[ix + 2] += (nearest.z - pos[ix + 2]) * 0.00008;

      pos[ix] += velocities[ix]; pos[ix + 1] += velocities[ix + 1]; pos[ix + 2] += velocities[ix + 2];
      velocities[ix] *= 0.985; velocities[ix + 1] *= 0.985; velocities[ix + 2] *= 0.985;
      for (const [axis, bound] of [[0, 7], [1, 4.5], [2, 3]] as const) {
        if (pos[ix + axis] > bound) pos[ix + axis] = -bound;
        if (pos[ix + axis] < -bound) pos[ix + axis] = bound;
      }
    }
    (pointsRef.current!.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    let seg = 0;
    const lp = linePositions;
    for (let i = 0; i < NETWORK && seg < MAX_SEGMENTS; i++) {
      const ax = pos[i * 3], ay = pos[i * 3 + 1], az = pos[i * 3 + 2];
      for (let j = i + 1; j < NETWORK && seg < MAX_SEGMENTS; j++) {
        const dx = ax - pos[j * 3], dy = ay - pos[j * 3 + 1], dz = az - pos[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < LINK_DIST * LINK_DIST) {
          lp[seg * 6] = ax; lp[seg * 6 + 1] = ay; lp[seg * 6 + 2] = az;
          lp[seg * 6 + 3] = pos[j * 3]; lp[seg * 6 + 4] = pos[j * 3 + 1]; lp[seg * 6 + 5] = pos[j * 3 + 2];
          seg++;
        }
      }
    }
    const lineGeo = linesRef.current!.geometry;
    (lineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    lineGeo.setDrawRange(0, seg * 2);
    (linesRef.current!.material as THREE.LineBasicMaterial).opacity = (theme === "dark" ? 0.06 : 0.05) + act * 0.22;
    const ptMat = pointsRef.current!.material as THREE.PointsMaterial;
    ptMat.opacity = PALETTE[theme].particleOpacity + act * 0.35;
    ptMat.size = 0.05 + act * 0.04;
  });

  const p = PALETTE[theme];
  return (
    <group ref={group}>
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} count={NETWORK} />
        </bufferGeometry>
        <pointsMaterial color={p.particle} size={0.05} transparent opacity={p.particleOpacity} sizeAttenuation depthWrite={false} />
      </points>
      <lineSegments ref={linesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} count={MAX_SEGMENTS * 2} />
        </bufferGeometry>
        <lineBasicMaterial color={p.particle} transparent opacity={0.1} depthWrite={false} />
      </lineSegments>
    </group>
  );
}

export default function ParticleBackground() {
  const [mounted, setMounted] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const activity = useRef(0);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onRM = () => setReduced(mq.matches);
    mq.addEventListener("change", onRM);

    const readTheme = () =>
      setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
    readTheme();
    const obs = new MutationObserver(readTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const unsub = subscribeActivity((v) => (activity.current = v));
    return () => { mq.removeEventListener("change", onRM); obs.disconnect(); unsub(); };
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none">
      <div className="absolute inset-0 grid-overlay opacity-60" />
      {mounted && (
        <Canvas key={theme} camera={{ position: [0, 0, 12], fov: 60 }} dpr={[1, 1.6]} gl={{ antialias: true, alpha: true }}>
          <Aurora theme={theme} activity={activity} />
          <Nebula theme={theme} />
          <Network theme={theme} activity={activity} reduced={reduced} />
          <Streaks theme={theme} />
        </Canvas>
      )}
    </div>
  );
}
