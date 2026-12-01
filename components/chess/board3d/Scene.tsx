"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Color, PieceSymbol, Square } from "chess.js";
import { useFrame, useStore, useThree } from "@react-three/fiber";
import {
  BoxGeometry,
  CanvasTexture,
  Color as ThreeColor,
  CircleGeometry,
  ExtrudeGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  RingGeometry,
  Shape,
  ShadowMaterial,
  SRGBColorSpace,
  type Group,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { BoardTheme } from "@/lib/board-theme";
import { createPieceGeometries } from "./geometry";
import type { TrackedPiece } from "./track";

const FILES = "abcdefgh";
const SIGNAL = "#e3b55b";
const DANGER = "#ef5b55";
const IVORY = "#f7f3ea";
const EBONY = "#25272c";

const MOVE_SECONDS = 0.3;
const HOP = 0.32;
const DEFAULT_POL = 0.92;
const POL_RANGE: [number, number] = [0.38, 1.28];
const AZ_RANGE = 1.1;
const DISTANCE = 22;

/** Board space: a square is 1 unit, the centre of the board is the origin, white sits at +z. */
function squareX(square: Square): number {
  return FILES.indexOf(square[0]) - 3.5;
}
function squareZ(square: Square): number {
  return 4.5 - Number(square[1]);
}
const ALL_SQUARES: Square[] = Array.from({ length: 64 }, (_, i) => `${FILES[i % 8]}${8 - Math.floor(i / 8)}` as Square);

function parseOverlay(css: string): { color: string; opacity: number } {
  const m = css.match(/(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)/);
  if (!m) return { color: SIGNAL, opacity: 0.45 };
  return { color: `rgb(${m[1]}, ${m[2]}, ${m[3]})`, opacity: Number(m[4]) };
}

function roundedRect(half: number, r: number): Shape {
  const s = new Shape();
  s.moveTo(-half + r, -half);
  s.lineTo(half - r, -half);
  s.quadraticCurveTo(half, -half, half, -half + r);
  s.lineTo(half, half - r);
  s.quadraticCurveTo(half, half, half - r, half);
  s.lineTo(-half + r, half);
  s.quadraticCurveTo(-half, half, -half, half - r);
  s.lineTo(-half, -half + r);
  s.quadraticCurveTo(-half, -half, -half + r, -half);
  return s;
}

function labelTexture(char: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(231, 226, 216, 0.62)";
    ctx.font = "600 56px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(char, 48, 52);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const noRaycast = () => null;

type SceneProps = {
  pieces: TrackedPiece[];
  theme: BoardTheme;
  orientation: "white" | "black";
  turn: Color;
  selected: Square | null;
  targets: Array<{ square: Square; capture: boolean }>;
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  canMove: boolean;
  reduced: boolean;
  onSquare: (square: Square) => void;
};

export default function Scene({
  pieces,
  theme,
  orientation,
  turn,
  selected,
  targets,
  lastMove,
  checkSquare,
  canMove,
  reduced,
  onSquare,
}: SceneProps) {
  const store = useStore();

  // Everything below is built once and shared by all pieces and squares.
  const assets = useMemo(() => {
    const labels = [...FILES, ..."12345678"].map((c) => labelTexture(c));
    return {
      geos: createPieceGeometries(),
      ivory: new MeshPhysicalMaterial({ color: IVORY, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
      ebony: new MeshPhysicalMaterial({ color: EBONY, roughness: 0.28, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
      squareGeo: new BoxGeometry(1, 0.1, 1),
      plane: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      dot: new CircleGeometry(0.17, 32).rotateX(-Math.PI / 2),
      ring: new RingGeometry(0.37, 0.46, 48).rotateX(-Math.PI / 2),
      frame: (() => {
        const shape = roundedRect(4.62, 0.16);
        shape.holes.push(roundedRect(4.0, 0.02));
        return new ExtrudeGeometry(shape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.04,
          bevelSegments: 3,
          curveSegments: 6,
        }).rotateX(-Math.PI / 2);
      })(),
      slab: new ExtrudeGeometry(roundedRect(4.78, 0.3), {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 3,
        curveSegments: 8,
      }).rotateX(-Math.PI / 2),
      frameMat: new MeshStandardMaterial({ color: "#1d1e23", roughness: 0.42, metalness: 0.2 }),
      slabMat: new MeshStandardMaterial({ color: "#121316", roughness: 0.55, metalness: 0.1 }),
      labelGeo: new PlaneGeometry(0.28, 0.28).rotateX(-Math.PI / 2),
      labels,
      labelMats: labels.map((t) => new MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })),
      glow: glowTexture(),
      shadowMat: new ShadowMaterial({ opacity: 0.42 }),
    };
  }, []);

  // Square and highlight materials follow the board theme.
  const themed = useMemo(() => {
    const last = parseOverlay(theme.lastMove);
    return {
      light: new MeshStandardMaterial({ color: new ThreeColor(theme.light), roughness: 0.52, metalness: 0.02 }),
      dark: new MeshStandardMaterial({ color: new ThreeColor(theme.dark), roughness: 0.5, metalness: 0.02 }),
      last: new MeshBasicMaterial({
        color: last.color,
        opacity: Math.min(0.75, last.opacity * 1.25),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    };
  }, [theme]);

  const fixed = useMemo(
    () => ({
      selected: new MeshBasicMaterial({ color: SIGNAL, opacity: 0.62, transparent: true, depthWrite: false, toneMapped: false }),
      marker: new MeshBasicMaterial({ color: SIGNAL, opacity: 0.92, transparent: true, depthWrite: false, toneMapped: false }),
      check: new MeshBasicMaterial({
        color: DANGER,
        opacity: 0.95,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        map: assets.glow,
      }),
    }),
    [assets.glow],
  );

  useEffect(() => {
    return () => {
      for (const g of Object.values(assets.geos)) g.dispose();
      assets.ivory.dispose();
      assets.ebony.dispose();
      assets.squareGeo.dispose();
      assets.plane.dispose();
      assets.dot.dispose();
      assets.ring.dispose();
      assets.frame.dispose();
      assets.slab.dispose();
      assets.frameMat.dispose();
      assets.slabMat.dispose();
      assets.labelGeo.dispose();
      assets.labelMats.forEach((m) => m.dispose());
      assets.labels.forEach((t) => t.dispose());
      assets.glow.dispose();
      assets.shadowMat.dispose();
    };
  }, [assets]);

  useEffect(() => {
    return () => {
      themed.light.dispose();
      themed.dark.dispose();
      themed.last.dispose();
    };
  }, [themed]);

  useEffect(() => {
    return () => {
      fixed.selected.dispose();
      fixed.marker.dispose();
      fixed.check.dispose();
    };
  }, [fixed]);

  // Studio environment for reflections, and a canvas that lets the page scroll vertically.
  useEffect(() => {
    const { gl, scene, invalidate } = store.getState();
    gl.domElement.style.touchAction = "pan-y";
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.5;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
      room.dispose();
    };
  }, [store]);

  const setCursor = (pointer: boolean) => {
    store.getState().gl.domElement.style.cursor = pointer ? "pointer" : "";
  };
  const targetSet = useMemo(() => new Set(targets.map((t) => t.square)), [targets]);
  const labelRotation = orientation === "white" ? 0 : Math.PI;

  return (
    <>
      <CameraRig orientation={orientation} reduced={reduced} />

      <hemisphereLight args={["#dfe6ff", "#1a1510", 0.35]} />
      <directionalLight
        position={[-5, 11, 7]}
        intensity={2.3}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={2}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={5}
      />
      <directionalLight position={[7, 5, -6]} intensity={0.7} color="#9fb4ff" />

      {/* Table: catches the board's shadow and nothing else */}
      <mesh geometry={assets.plane} material={assets.shadowMat} position={[0, -0.64, 0]} scale={40} receiveShadow raycast={noRaycast} />
      <mesh geometry={assets.slab} material={assets.slabMat} position={[0, -0.58, 0]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={assets.frame} material={assets.frameMat} position={[0, -0.12, 0]} castShadow receiveShadow raycast={noRaycast} />

      {/* Squares */}
      {ALL_SQUARES.map((sq) => {
        const light = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
        return (
          <mesh
            key={sq}
            geometry={assets.squareGeo}
            material={light ? themed.light : themed.dark}
            position={[squareX(sq), -0.05, squareZ(sq)]}
            receiveShadow
            onClick={(e) => {
              if (e.delta > 6) return;
              e.stopPropagation();
              onSquare(sq);
            }}
            onPointerOver={() => setCursor(targetSet.has(sq))}
            onPointerOut={() => setCursor(false)}
          />
        );
      })}

      {/* Coordinates on the frame */}
      <group rotation={[0, labelRotation, 0]}>
        {[...FILES].map((f, i) => (
          <mesh
            key={f}
            geometry={assets.labelGeo}
            material={assets.labelMats[i]}
            position={[(i - 3.5) * (labelRotation ? -1 : 1), 0.065, labelRotation ? -4.31 : 4.31]}
            raycast={noRaycast}
          />
        ))}
        {[..."12345678"].map((r, i) => (
          <mesh
            key={r}
            geometry={assets.labelGeo}
            material={assets.labelMats[8 + i]}
            position={[labelRotation ? 4.31 : -4.31, 0.065, (4.5 - Number(r)) * (labelRotation ? -1 : 1)]}
            raycast={noRaycast}
          />
        ))}
      </group>

      {/* Highlights */}
      {lastMove &&
        [lastMove.from, lastMove.to].map((sq) => (
          <mesh
            key={`last-${sq}`}
            geometry={assets.plane}
            material={themed.last}
            position={[squareX(sq), 0.008, squareZ(sq)]}
            raycast={noRaycast}
          />
        ))}
      {selected && (
        <mesh
          geometry={assets.plane}
          material={fixed.selected}
          position={[squareX(selected), 0.012, squareZ(selected)]}
          raycast={noRaycast}
        />
      )}
      {checkSquare && (
        <mesh
          geometry={assets.plane}
          material={fixed.check}
          position={[squareX(checkSquare), 0.016, squareZ(checkSquare)]}
          scale={1.7}
          raycast={noRaycast}
        />
      )}
      {targets.map(({ square, capture }) => (
        <mesh
          key={`to-${square}`}
          geometry={capture ? assets.ring : assets.dot}
          material={fixed.marker}
          position={[squareX(square), 0.02, squareZ(square)]}
          raycast={noRaycast}
        />
      ))}

      {/* Pieces */}
      {pieces.map((piece) => (
        <PieceMesh
          key={piece.id}
          piece={piece}
          geometry={assets.geos[piece.type]}
          material={piece.color === "w" ? assets.ivory : assets.ebony}
          selected={selected === piece.square && piece.alive}
          interactive={canMove && piece.color === turn}
          reduced={reduced}
          onSquare={onSquare}
          setCursor={setCursor}
        />
      ))}
    </>
  );
}

type PieceMeshProps = {
  piece: TrackedPiece;
  geometry: ReturnType<typeof createPieceGeometries>[PieceSymbol];
  material: MeshPhysicalMaterial;
  selected: boolean;
  interactive: boolean;
  reduced: boolean;
  onSquare: (square: Square) => void;
  setCursor: (pointer: boolean) => void;
};

type PieceState = {
  ready: boolean;
  x: number;
  z: number;
  fx: number;
  fz: number;
  tx: number;
  tz: number;
  t: number;
  hop: number;
  scale: number;
  delay: number;
  lift: number;
  alive: boolean;
  selected: boolean;
};

function PieceMesh({ piece, geometry, material, selected, interactive, reduced, onSquare, setCursor }: PieceMeshProps) {
  const group = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const state = useRef<PieceState>({
    ready: false,
    x: 0,
    z: 0,
    fx: 0,
    fz: 0,
    tx: 0,
    tz: 0,
    t: 1,
    hop: 0,
    scale: 1,
    delay: 0,
    lift: 0,
    alive: true,
    selected: false,
  });

  // A new square or a capture starts a glide or a fade; the first placement is instant.
  useLayoutEffect(() => {
    const s = state.current;
    const tx = squareX(piece.square);
    const tz = squareZ(piece.square);
    if (!s.ready || reduced) {
      s.ready = true;
      s.x = s.fx = s.tx = tx;
      s.z = s.fz = s.tz = tz;
      s.t = 1;
      s.hop = 0;
      s.scale = piece.alive ? 1 : 0;
      s.delay = 0;
      s.lift = selected ? 0.16 : 0;
    } else {
      if (tx !== s.tx || tz !== s.tz) {
        s.fx = s.x;
        s.fz = s.z;
        s.t = 0;
      }
      s.tx = tx;
      s.tz = tz;
      if (piece.alive !== s.alive) s.delay = piece.alive ? 0 : 0.14;
    }
    s.alive = piece.alive;
    s.selected = selected;
    const g = group.current;
    if (g) {
      g.position.set(s.x, s.hop + s.lift, s.z);
      g.scale.setScalar(Math.max(s.scale, 0.0001));
      g.visible = s.scale > 0.001;
    }
    invalidate();
  }, [piece.square, piece.alive, selected, reduced, invalidate]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const s = state.current;
    let busy = false;

    if (s.t < 1) {
      s.t = Math.min(1, s.t + delta / MOVE_SECONDS);
      const e = s.t < 0.5 ? 4 * s.t ** 3 : 1 - (-2 * s.t + 2) ** 3 / 2;
      s.x = s.fx + (s.tx - s.fx) * e;
      s.z = s.fz + (s.tz - s.fz) * e;
      s.hop = Math.sin(Math.PI * s.t) * HOP * (piece.type === "n" ? 1.5 : 0.7);
      busy = s.t < 1;
    }

    if (s.delay > 0) {
      s.delay -= delta;
      busy = true;
    } else {
      const goal = s.alive ? 1 : 0;
      if (s.scale !== goal) {
        const step = delta * 4.5;
        s.scale = s.scale < goal ? Math.min(goal, s.scale + step) : Math.max(goal, s.scale - step);
        busy = true;
      }
    }

    const liftGoal = s.selected ? 0.16 : 0;
    if (s.lift !== liftGoal) {
      s.lift += (liftGoal - s.lift) * (1 - Math.exp(-delta * 16));
      if (Math.abs(liftGoal - s.lift) < 0.002) s.lift = liftGoal;
      else busy = true;
    }

    const fade = s.scale * s.scale * (3 - 2 * s.scale);
    g.position.set(s.x, s.hop + s.lift - (1 - fade) * 0.25, s.z);
    g.scale.setScalar(Math.max(fade, 0.0001));
    g.visible = fade > 0.001;
    if (busy) invalidate();
  });

  const facing = piece.type === "n" ? (piece.color === "w" ? Math.PI / 2 : -Math.PI / 2) : 0;

  return (
    <group ref={group}>
      <mesh
        geometry={geometry}
        material={material}
        rotation={[0, facing, 0]}
        castShadow
        receiveShadow
        onClick={(e) => {
          if (e.delta > 6 || !piece.alive) return;
          e.stopPropagation();
          onSquare(piece.square);
        }}
        onPointerOver={() => piece.alive && setCursor(interactive)}
        onPointerOut={() => setCursor(false)}
      />
    </group>
  );
}

/** Angled view that eases towards its target. Drag to orbit within limits; double-click to reset. */
function CameraRig({ orientation, reduced }: { orientation: "white" | "black"; reduced: boolean }) {
  const { camera, gl, invalidate } = useThree();
  const base = orientation === "white" ? 0 : Math.PI;
  const view = useRef({ az: base, pol: DEFAULT_POL, tAz: base, tPol: DEFAULT_POL, base });

  useEffect(() => {
    const v = view.current;
    v.base = base;
    v.tAz = base;
    v.tPol = DEFAULT_POL;
    invalidate();
  }, [base, invalidate]);

  useEffect(() => {
    const el = gl.domElement;
    const v = view.current;
    let drag: { x: number; y: number; id: number; active: boolean } | null = null;

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.active = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Capture is a nicety; dragging still works without it.
        }
        el.style.cursor = "grabbing";
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      const size = Math.max(1, el.clientWidth);
      v.tAz = Math.min(v.base + AZ_RANGE, Math.max(v.base - AZ_RANGE, v.tAz - (dx / size) * 3.4));
      v.tPol = Math.min(POL_RANGE[1], Math.max(POL_RANGE[0], v.tPol - (dy / size) * 2.4));
      invalidate();
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.active) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // Already released.
        }
        el.style.cursor = "";
      }
      drag = null;
    };
    const reset = () => {
      v.tAz = v.base;
      v.tPol = DEFAULT_POL;
      invalidate();
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("dblclick", reset);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("dblclick", reset);
    };
  }, [gl, invalidate]);

  useFrame((_, delta) => {
    const v = view.current;
    const k = reduced ? 1 : 1 - Math.exp(-delta * 8);
    v.az += (v.tAz - v.az) * k;
    v.pol += (v.tPol - v.pol) * k;
    const moving = Math.abs(v.tAz - v.az) > 0.0006 || Math.abs(v.tPol - v.pol) > 0.0006;
    if (!moving) {
      v.az = v.tAz;
      v.pol = v.tPol;
    }
    const sinP = Math.sin(v.pol);
    camera.position.set(DISTANCE * sinP * Math.sin(v.az), DISTANCE * Math.cos(v.pol), DISTANCE * sinP * Math.cos(v.az));
    camera.lookAt(0, 0.1, 0);
    if (moving) invalidate();
  });

  return null;
}
