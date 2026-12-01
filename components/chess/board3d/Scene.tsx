"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Color, PieceSymbol, Square } from "chess.js";
import { useFrame, useStore, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  BoxGeometry,
  CircleGeometry,
  Color as ThreeColor,
  CylinderGeometry,
  ExtrudeGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  RingGeometry,
  Shape,
  ShapeGeometry,
  ShadowMaterial,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Group,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { BoardTheme } from "@/lib/board-theme";
import { createPieceGeometries } from "./geometry";
import { loadStaunton, loadedStaunton, type PieceGeometries } from "./models";
import { blobTexture, boardTexture, frameTexture, grainBumpTexture, labelTexture, ringTexture } from "./textures";
import type { TrackedPiece } from "./track";

const FILES = "abcdefgh";
const SIGNAL = "#e3b55b";
const DANGER = "#ef5b55";

const HOP = 0.1;
const KNIGHT_HOP = 0.5;
const DEFAULT_POL = 0.92;
const POL_RANGE: [number, number] = [0.38, 1.28];
const AZ_RANGE = 1.1;
const DISTANCE = 22;
const INTRO_SECONDS = 1.5;
const DRAG_LIFT = 0.34;
const HOVER_LIFT = 0.07;
const SELECT_LIFT = 0.16;

/** Board space: a square is 1 unit, the centre of the board is the origin, white sits at +z. */
function squareX(square: Square): number {
  return FILES.indexOf(square[0]) - 3.5;
}
function squareZ(square: Square): number {
  return 4.5 - Number(square[1]);
}
function squareAt(x: number, z: number): Square | null {
  const file = Math.floor(x + 4);
  const row = Math.floor(z + 4);
  if (file < 0 || file > 7 || row < 0 || row > 7) return null;
  return `${FILES[file]}${8 - row}` as Square;
}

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

const noRaycast = () => null;
const meshRaycast = Mesh.prototype.raycast;

/* Reused by every drag move so the pointer path allocates nothing. */
const ray = new Raycaster();
const ndc = new Vector2();
const floor = new Plane(new Vector3(0, 1, 0), 0);
const hitPoint = new Vector3();

function pointOnBoard(clientX: number, clientY: number, el: HTMLElement, camera: PerspectiveCamera): Vector3 | null {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(floor, hitPoint);
}

/** Shared between the camera rig and the pieces so one gesture is either an orbit or a piece drag. */
class Gesture {
  /** A piece drag owns this pointer: the camera must not orbit. */
  claimed = false;
  /** The pointer travelled as a drag: the click that follows is not a click. */
  dragged = false;
  reset() {
    this.claimed = false;
    this.dragged = false;
  }
  claim() {
    this.claimed = true;
  }
  release() {
    this.claimed = false;
  }
  drag() {
    this.dragged = true;
  }
}

type Api = {
  canMove: boolean;
  selected: Square | null;
  targets: Set<Square>;
  onSquare: (square: Square) => void;
};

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

function heightOf(g: BufferGeometry): number {
  if (!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox ? g.boundingBox.max.y : 1;
}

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
  const [gesture] = useState(() => new Gesture());
  const dropTile = useRef<Mesh>(null);
  const api = useRef<Api>({ canMove, selected, targets: new Set(), onSquare });
  const targetSet = useMemo(() => new Set(targets.map((t) => t.square)), [targets]);
  useLayoutEffect(() => {
    api.current = { canMove, selected, targets: targetSet, onSquare };
  });

  // Everything below is built once and shared by all pieces and squares.
  const assets = useMemo(() => {
    const labels = [...FILES, ..."12345678"].map((c) => labelTexture(c));
    const ivory = new MeshPhysicalMaterial({
      color: "#f2e6cd",
      roughness: 0.4,
      clearcoat: 0.28,
      clearcoatRoughness: 0.34,
      sheen: 0.5,
      sheenRoughness: 0.55,
      sheenColor: new ThreeColor("#ffe2a8"),
    });
    const ebony = new MeshPhysicalMaterial({
      color: "#19181b",
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.5,
    });
    const frameTex = frameTexture();
    const bump = grainBumpTexture();
    const frameShape = roundedRect(4.62, 0.16);
    frameShape.holes.push(roundedRect(4.04, 0.02));
    const inlayShape = roundedRect(4.2, 0.03);
    inlayShape.holes.push(roundedRect(4.15, 0.02));
    const blob = blobTexture();
    return {
      geos: createPieceGeometries(),
      ivory,
      ebony,
      ivoryFade: ivory.clone(),
      ebonyFade: ebony.clone(),
      plane: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      dot: new CircleGeometry(0.17, 32).rotateX(-Math.PI / 2),
      ring: new RingGeometry(0.37, 0.46, 48).rotateX(-Math.PI / 2),
      hit: new CylinderGeometry(0.36, 0.36, 1, 12).translate(0, 0.5, 0),
      hitMat: new MeshBasicMaterial({ visible: false }),
      bodyGeo: new BoxGeometry(8, 0.2, 8),
      bodyMat: new MeshStandardMaterial({ color: "#16171a", roughness: 0.7 }),
      frame: new ExtrudeGeometry(frameShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 3,
        curveSegments: 6,
      }).rotateX(-Math.PI / 2),
      inlay: new ShapeGeometry(inlayShape, 4).rotateX(-Math.PI / 2),
      inlayMat: new MeshStandardMaterial({
        color: SIGNAL,
        roughness: 0.32,
        metalness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      slab: new ExtrudeGeometry(roundedRect(4.78, 0.3), {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 3,
        curveSegments: 8,
      }).rotateX(-Math.PI / 2),
      frameTex,
      frameMat: new MeshPhysicalMaterial({
        color: "#6a4a30",
        map: frameTex,
        roughness: 0.5,
        clearcoat: 0.35,
        clearcoatRoughness: 0.35,
      }),
      slabMat: new MeshStandardMaterial({ color: "#121316", roughness: 0.55, metalness: 0.1 }),
      labelGeo: new PlaneGeometry(0.3, 0.3).rotateX(-Math.PI / 2),
      labels,
      labelMats: labels.map(
        (t) =>
          new MeshBasicMaterial({
            map: t,
            transparent: true,
            toneMapped: false,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
          }),
      ),
      bump,
      blob,
      ringTex: ringTexture(),
      shadowMat: new ShadowMaterial({ opacity: 0.4 }),
      blobShadow: new MeshBasicMaterial({
        color: "#000000",
        map: blob,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        toneMapped: false,
      }),
      tableAO: new MeshBasicMaterial({
        color: "#000000",
        map: blob,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        toneMapped: false,
      }),
    };
  }, []);

  // Sculpted pieces replace the procedural ones once the GLB arrives; any piece it lacks keeps its fallback.
  const [sculpted, setSculpted] = useState<Partial<PieceGeometries> | null>(() => loadedStaunton());
  useEffect(() => {
    let live = true;
    void loadStaunton().then((found) => {
      if (live && found) setSculpted(found);
    });
    return () => {
      live = false;
    };
  }, []);
  const geos = useMemo<PieceGeometries>(() => ({ ...assets.geos, ...sculpted }), [assets.geos, sculpted]);
  const heights = useMemo(() => {
    const out = {} as Record<PieceSymbol, number>;
    for (const t of Object.keys(geos) as PieceSymbol[]) out[t] = heightOf(geos[t]) + 0.06;
    return out;
  }, [geos]);

  // Square and highlight materials follow the board theme.
  const themed = useMemo(() => {
    const last = parseOverlay(theme.lastMove);
    const map = boardTexture(theme);
    return {
      map,
      board: new MeshStandardMaterial({ map, bumpMap: assets.bump, bumpScale: 0.9, roughness: 0.46, metalness: 0.02 }),
      last: new MeshBasicMaterial({
        color: last.color,
        opacity: Math.min(0.78, last.opacity * 1.3),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    };
  }, [theme, assets.bump]);

  const fixed = useMemo(
    () => ({
      selected: new MeshBasicMaterial({ color: SIGNAL, opacity: 0.62, transparent: true, depthWrite: false, toneMapped: false }),
      drop: new MeshBasicMaterial({ color: SIGNAL, opacity: 0.55, transparent: true, depthWrite: false, toneMapped: false }),
      marker: new MeshBasicMaterial({ color: SIGNAL, opacity: 0.92, transparent: true, depthWrite: false, toneMapped: false }),
      check: new MeshBasicMaterial({
        color: DANGER,
        opacity: 0.9,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        map: assets.ringTex,
      }),
    }),
    [assets.ringTex],
  );

  useEffect(() => {
    return () => {
      for (const g of Object.values(assets.geos)) g.dispose();
      for (const m of [
        assets.ivory,
        assets.ebony,
        assets.ivoryFade,
        assets.ebonyFade,
        assets.frameMat,
        assets.slabMat,
        assets.inlayMat,
        assets.bodyMat,
        assets.hitMat,
        assets.shadowMat,
        assets.blobShadow,
        assets.tableAO,
        ...assets.labelMats,
      ]) {
        m.dispose();
      }
      for (const g of [
        assets.plane,
        assets.dot,
        assets.ring,
        assets.hit,
        assets.bodyGeo,
        assets.frame,
        assets.inlay,
        assets.slab,
        assets.labelGeo,
      ]) {
        g.dispose();
      }
      for (const t of [...assets.labels, assets.frameTex, assets.bump, assets.blob, assets.ringTex]) t.dispose();
    };
  }, [assets]);

  useEffect(() => {
    return () => {
      themed.board.dispose();
      themed.map.dispose();
      themed.last.dispose();
    };
  }, [themed]);

  useEffect(() => {
    return () => {
      fixed.selected.dispose();
      fixed.drop.dispose();
      fixed.marker.dispose();
      fixed.check.dispose();
    };
  }, [fixed]);

  // Studio environment for reflections.
  useEffect(() => {
    const { gl, scene, invalidate } = store.getState();
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
      room.dispose();
    };
  }, [store]);

  // On your move the board owns touch (so a piece can be dragged); otherwise the page may scroll vertically.
  useEffect(() => {
    const el = store.getState().gl.domElement;
    el.style.touchAction = canMove ? "none" : "pan-y";
  }, [store, canMove]);

  const setCursor = (cursor: "pointer" | "grabbing" | "") => {
    store.getState().gl.domElement.style.cursor = cursor;
  };
  const labelRotation = orientation === "white" ? 0 : Math.PI;

  return (
    <>
      <CameraRig orientation={orientation} reduced={reduced} gesture={gesture} />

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

      {/* Table: catches the board's shadow, plus a soft pool of darkness so the board sits on something */}
      <mesh geometry={assets.plane} material={assets.shadowMat} position={[0, -0.64, 0]} scale={40} receiveShadow raycast={noRaycast} />
      <mesh geometry={assets.plane} material={assets.tableAO} position={[0, -0.63, 0]} scale={17} raycast={noRaycast} />
      <mesh geometry={assets.slab} material={assets.slabMat} position={[0, -0.58, 0]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={assets.frame} material={assets.frameMat} position={[0, -0.12, 0]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={assets.inlay} material={assets.inlayMat} position={[0, 0.064, 0]} raycast={noRaycast} />

      {/* The playing surface: one textured plane, squares are found from the hit point */}
      <mesh geometry={assets.bodyGeo} material={assets.bodyMat} position={[0, -0.101, 0]} raycast={noRaycast} />
      <mesh
        geometry={assets.plane}
        material={themed.board}
        scale={8}
        receiveShadow
        onClick={(e) => {
          if (e.delta > 6 || gesture.dragged) return;
          const sq = squareAt(e.point.x, e.point.z);
          if (!sq) return;
          e.stopPropagation();
          onSquare(sq);
        }}
        onPointerMove={(e) => {
          if (gesture.claimed) return;
          const sq = squareAt(e.point.x, e.point.z);
          setCursor(sq && targetSet.has(sq) ? "pointer" : "");
        }}
        onPointerOut={() => setCursor("")}
      />

      {/* Coordinates inlaid in the frame */}
      <group rotation={[0, labelRotation, 0]}>
        {[...FILES].map((f, i) => (
          <mesh
            key={f}
            geometry={assets.labelGeo}
            material={assets.labelMats[i]}
            position={[(i - 3.5) * (labelRotation ? -1 : 1), 0.066, labelRotation ? -4.4 : 4.4]}
            raycast={noRaycast}
          />
        ))}
        {[..."12345678"].map((r, i) => (
          <mesh
            key={r}
            geometry={assets.labelGeo}
            material={assets.labelMats[8 + i]}
            position={[labelRotation ? 4.4 : -4.4, 0.066, (4.5 - Number(r)) * (labelRotation ? -1 : 1)]}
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
      <mesh ref={dropTile} geometry={assets.plane} material={fixed.drop} position={[0, 0.014, 0]} visible={false} raycast={noRaycast} />
      {checkSquare && <CheckRing key={checkSquare} square={checkSquare} geometry={assets.plane} material={fixed.check} reduced={reduced} />}
      {targets.map(({ square, capture }) => (
        <mesh
          key={`to-${square}`}
          geometry={capture ? assets.ring : assets.dot}
          material={fixed.marker}
          position={[squareX(square), 0.02, squareZ(square)]}
          raycast={noRaycast}
        />
      ))}

      {/* Compiles the fade variants of the piece materials up front, so the first capture doesn't stutter */}
      <mesh geometry={assets.plane} material={assets.ivoryFade} position={[0, 0.5, 0]} scale={0.0001} raycast={noRaycast} />
      <mesh geometry={assets.plane} material={assets.ebonyFade} position={[0, 0.5, 0]} scale={0.0001} raycast={noRaycast} />

      {/* Pieces */}
      {pieces.map((piece) => (
        <PieceMesh
          key={piece.id}
          piece={piece}
          geometry={geos[piece.type]}
          height={heights[piece.type]}
          material={piece.color === "w" ? assets.ivory : assets.ebony}
          hitGeometry={assets.hit}
          hitMaterial={assets.hitMat}
          shadowGeometry={assets.plane}
          shadowMaterial={assets.blobShadow}
          selected={selected === piece.square && piece.alive}
          interactive={canMove && piece.color === turn}
          reduced={reduced}
          api={api}
          gesture={gesture}
          dropTile={dropTile}
          setCursor={setCursor}
        />
      ))}
    </>
  );
}

function CheckRing({
  square,
  geometry,
  material,
  reduced,
}: {
  square: Square;
  geometry: BufferGeometry;
  material: MeshBasicMaterial;
  reduced: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const k = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.6);
    m.scale.setScalar(1.55 + 0.4 * k);
    (m.material as MeshBasicMaterial).opacity = 0.5 + 0.45 * k;
    if (!reduced) invalidate();
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={[squareX(square), 0.016, squareZ(square)]}
      scale={1.8}
      raycast={noRaycast}
    />
  );
}

type PieceMeshProps = {
  piece: TrackedPiece;
  geometry: BufferGeometry;
  height: number;
  material: MeshPhysicalMaterial;
  hitGeometry: BufferGeometry;
  hitMaterial: MeshBasicMaterial;
  shadowGeometry: BufferGeometry;
  shadowMaterial: MeshBasicMaterial;
  selected: boolean;
  interactive: boolean;
  reduced: boolean;
  api: RefObject<Api>;
  gesture: Gesture;
  dropTile: RefObject<Mesh | null>;
  setCursor: (cursor: "pointer" | "grabbing" | "") => void;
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
  dur: number;
  hop: number;
  scale: number;
  delay: number;
  lift: number;
  alive: boolean;
  selected: boolean;
  hover: boolean;
  drag: boolean;
  dx: number;
  dz: number;
  fadeMat: MeshPhysicalMaterial | null;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

function PieceMesh({
  piece,
  geometry,
  height,
  material,
  hitGeometry,
  hitMaterial,
  shadowGeometry,
  shadowMaterial,
  selected,
  interactive,
  reduced,
  api,
  gesture,
  dropTile,
  setCursor,
}: PieceMeshProps) {
  const group = useRef<Group>(null);
  const body = useRef<Mesh>(null);
  const shadow = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const live = useRef({ piece, interactive });
  const stopDrag = useRef<(() => void) | null>(null);
  const state = useRef<PieceState>({
    ready: false,
    x: 0,
    z: 0,
    fx: 0,
    fz: 0,
    tx: 0,
    tz: 0,
    t: 1,
    dur: 0.3,
    hop: 0,
    scale: 1,
    delay: 0,
    lift: 0,
    alive: true,
    selected: false,
    hover: false,
    drag: false,
    dx: 0,
    dz: 0,
    fadeMat: null,
  });

  useLayoutEffect(() => {
    live.current = { piece, interactive };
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
      s.lift = selected ? SELECT_LIFT : 0;
    } else {
      if (tx !== s.tx || tz !== s.tz) {
        s.fx = s.x;
        s.fz = s.z;
        s.t = 0;
        const dist = Math.hypot(tx - s.x, tz - s.z);
        s.dur = Math.min(0.5, 0.26 + 0.045 * dist);
      }
      s.tx = tx;
      s.tz = tz;
      if (piece.alive !== s.alive) s.delay = piece.alive ? 0 : 0.12;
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

  useEffect(() => {
    const s = state.current;
    return () => {
      stopDrag.current?.();
      s.fadeMat?.dispose();
      s.fadeMat = null;
    };
  }, []);

  useFrame((_, delta) => {
    const g = group.current;
    const m = body.current;
    if (!g || !m) return;
    const s = state.current;
    const dt = Math.min(delta, 0.05);
    let busy = false;

    if (s.drag) {
      const k = 1 - Math.exp(-dt * 30);
      s.x += (s.dx - s.x) * k;
      s.z += (s.dz - s.z) * k;
      s.hop = 0;
      busy = true;
    } else if (s.t < 1) {
      s.t = Math.min(1, s.t + dt / s.dur);
      const e = s.t < 0.5 ? 4 * s.t ** 3 : 1 - (-2 * s.t + 2) ** 3 / 2;
      s.x = s.fx + (s.tx - s.fx) * e;
      s.z = s.fz + (s.tz - s.fz) * e;
      const dist = Math.hypot(s.tx - s.fx, s.tz - s.fz);
      const amp = piece.type === "n" ? KNIGHT_HOP : HOP + 0.02 * Math.min(dist, 6);
      s.hop = Math.sin(Math.PI * s.t) * amp;
      busy = s.t < 1;
    }

    if (s.delay > 0) {
      s.delay -= dt;
      busy = true;
    } else {
      const goal = s.alive ? 1 : 0;
      if (s.scale !== goal) {
        const step = dt * 4;
        s.scale = s.scale < goal ? Math.min(goal, s.scale + step) : Math.max(goal, s.scale - step);
        busy = true;
      }
    }

    const liftGoal = s.drag ? DRAG_LIFT : s.selected ? SELECT_LIFT : s.hover ? HOVER_LIFT : 0;
    if (s.lift !== liftGoal) {
      s.lift += (liftGoal - s.lift) * (1 - Math.exp(-dt * 16));
      if (Math.abs(liftGoal - s.lift) < 0.002) s.lift = liftGoal;
      else busy = true;
    }

    const fade = smooth(s.scale);
    const y = s.hop + s.lift - (1 - fade) * 0.3;
    g.position.set(s.x, y, s.z);
    g.scale.setScalar(Math.max(fade, 0.0001));
    g.visible = fade > 0.001;

    // A captured piece fades on its own copy of the material; everyone else shares one.
    if (fade < 0.999 && !s.fadeMat) {
      const c = material.clone();
      c.transparent = true;
      s.fadeMat = c;
      m.material = c;
    }
    if (s.fadeMat) {
      s.fadeMat.opacity = fade;
      if (fade >= 0.999) {
        m.material = material;
        s.fadeMat.dispose();
        s.fadeMat = null;
      }
    }

    // The contact shadow stays on the board while the piece lifts, and spreads as it rises.
    const sh = shadow.current;
    if (sh) {
      sh.position.y = (0.02 - y) / Math.max(fade, 0.0001);
      sh.scale.setScalar(1.05 + s.lift * 1.1);
    }
    if (busy) invalidate();
  });

  function startDrag(native: PointerEvent) {
    const s = state.current;
    const el = gl.domElement;
    const startX = native.clientX;
    const startY = native.clientY;
    const id = native.pointerId;
    const threshold = native.pointerType === "touch" ? 10 : 6;
    let active = false;
    let over: Square | null = null;

    const showDrop = (sq: Square | null) => {
      const tile = dropTile.current;
      const legal = sq !== null && api.current.targets.has(sq);
      over = legal ? sq : null;
      if (!tile) return;
      tile.visible = legal;
      if (legal) tile.position.set(squareX(sq), 0.014, squareZ(sq));
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < threshold) return;
        active = true;
        gesture.drag();
        s.drag = true;
        s.dx = s.x;
        s.dz = s.z;
        setCursor("grabbing");
        if (api.current.selected !== live.current.piece.square) api.current.onSquare(live.current.piece.square);
      }
      const p = pointOnBoard(ev.clientX, ev.clientY, el, camera as PerspectiveCamera);
      if (p) {
        s.dx = Math.max(-4.2, Math.min(4.2, p.x));
        s.dz = Math.max(-4.2, Math.min(4.2, p.z));
        showDrop(squareAt(p.x, p.z));
      }
      invalidate();
    };

    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      stop();
      gesture.release();
      if (!active) return;
      const target = ev.type === "pointerup" ? over : null;
      s.drag = false;
      // Settle back onto the home square; if the move goes through, the new square takes over from here.
      const home = live.current.piece.square;
      s.fx = s.x;
      s.fz = s.z;
      s.tx = squareX(home);
      s.tz = squareZ(home);
      s.t = 0;
      s.dur = 0.18;
      showDrop(null);
      setCursor("");
      if (target && target !== home) api.current.onSquare(target);
      invalidate();
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      stopDrag.current = null;
    };

    stopDrag.current?.();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    stopDrag.current = stop;
  }

  const facing = piece.type === "n" ? (piece.color === "w" ? Math.PI / 2 : -Math.PI / 2) : 0;

  return (
    <group ref={group}>
      <mesh ref={shadow} geometry={shadowGeometry} material={shadowMaterial} position={[0, 0.02, 0]} renderOrder={2} raycast={noRaycast} />
      <mesh
        ref={body}
        geometry={geometry}
        material={material}
        rotation={[0, facing, 0]}
        castShadow
        receiveShadow
        raycast={noRaycast}
      />
      <mesh
        geometry={hitGeometry}
        material={hitMaterial}
        scale={[1, height, 1]}
        raycast={piece.alive ? meshRaycast : noRaycast}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          if (!piece.alive || e.nativeEvent.button !== 0) return;
          if (!api.current.canMove || !interactive) return;
          e.stopPropagation();
          gesture.claim();
          startDrag(e.nativeEvent);
        }}
        onClick={(e) => {
          if (!piece.alive) return;
          e.stopPropagation();
          if (e.delta > 6 || gesture.dragged) return;
          api.current.onSquare(piece.square);
        }}
        onPointerOver={(e) => {
          if (!piece.alive || state.current.drag) return;
          e.stopPropagation();
          if (interactive) {
            state.current.hover = true;
            setCursor("pointer");
            invalidate();
          }
        }}
        onPointerOut={() => {
          const s = state.current;
          if (s.drag) return;
          s.hover = false;
          setCursor("");
          invalidate();
        }}
      />
    </group>
  );
}

/** Angled view that eases towards its target, with a short dolly-in on first show. Drag (or right-drag) to orbit within limits; double-click to reset. */
function CameraRig({
  orientation,
  reduced,
  gesture,
}: {
  orientation: "white" | "black";
  reduced: boolean;
  gesture: Gesture;
}) {
  const { camera, gl, invalidate } = useThree();
  const base = orientation === "white" ? 0 : Math.PI;
  const view = useRef({ az: base, pol: DEFAULT_POL, tAz: base, tPol: DEFAULT_POL, base, intro: reduced ? 1 : 0 });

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
      gesture.reset();
      if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // A piece drag has taken this pointer (the piece's handler runs after this one's pointerdown).
      if (gesture.claimed) {
        drag = null;
        return;
      }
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
    const menu = (e: Event) => e.preventDefault();

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("dblclick", reset);
    el.addEventListener("contextmenu", menu);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("dblclick", reset);
      el.removeEventListener("contextmenu", menu);
    };
  }, [gl, invalidate, gesture]);

  useFrame((_, delta) => {
    const v = view.current;
    const dt = Math.min(delta, 0.05);
    const k = reduced ? 1 : 1 - Math.exp(-dt * 8);
    v.az += (v.tAz - v.az) * k;
    v.pol += (v.tPol - v.pol) * k;
    let moving = Math.abs(v.tAz - v.az) > 0.0006 || Math.abs(v.tPol - v.pol) > 0.0006;
    if (!moving) {
      v.az = v.tAz;
      v.pol = v.tPol;
    }
    // Intro: start further back, lower and turned a little, then settle (ease-out quart).
    let far = 0;
    if (v.intro < 1) {
      v.intro = Math.min(1, v.intro + dt / INTRO_SECONDS);
      far = (1 - v.intro) ** 4;
      moving = true;
    }
    const pol = v.pol + 0.3 * far;
    const az = v.az + 0.45 * far * (v.base === 0 ? 1 : -1);
    const dist = DISTANCE * (1 + 0.3 * far);
    const sinP = Math.sin(pol);
    camera.position.set(dist * sinP * Math.sin(az), dist * Math.cos(pol), dist * sinP * Math.cos(az));
    camera.lookAt(0, 0.1, 0);
    if (moving) invalidate();
  });

  return null;
}
