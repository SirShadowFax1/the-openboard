import type { PieceSymbol } from "chess.js";
import { BufferGeometry, Mesh, Vector3, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Sculpted Staunton set: six meshes named pawn, knight, bishop, rook, queen, king (Y-up, origin at the base centre). */
export const STAUNTON_URL = "/models/staunton.glb";

const NAMES: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const KING_HEIGHT = 1.15;

export type PieceGeometries = Record<PieceSymbol, BufferGeometry>;

let pending: Promise<Partial<PieceGeometries> | null> | null = null;
let loaded: Partial<PieceGeometries> | null = null;

/** The sculpted geometries once loaded, or null (not loaded yet, or unavailable). */
export function loadedStaunton(): Partial<PieceGeometries> | null {
  return loaded;
}

/**
 * Loads the GLB once per page (module-level promise). Resolves to whichever pieces it contains, or null if the
 * file is missing or broken; callers keep the procedural pieces for anything absent. A failure is not remembered,
 * so a later mount can try again.
 */
export function loadStaunton(): Promise<Partial<PieceGeometries> | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!pending) {
    pending = new GLTFLoader()
      .loadAsync(STAUNTON_URL)
      .then((gltf) => {
        const found = extract(gltf.scene);
        loaded = found;
        return found;
      })
      .catch(() => {
        pending = null;
        return null;
      });
  }
  return pending;
}

function findNode(root: Object3D, name: string): Object3D | null {
  let exact: Object3D | null = null;
  let prefix: Object3D | null = null;
  root.traverse((o) => {
    const n = o.name.toLowerCase();
    if (!exact && n === name) exact = o;
    else if (!prefix && n.startsWith(name)) prefix = o;
  });
  return exact ?? prefix;
}

/** All meshes under a node, baked into the node's own space and merged into one geometry. */
function bake(node: Object3D): BufferGeometry | null {
  const position = node.getWorldPosition(new Vector3());
  const parts: BufferGeometry[] = [];
  node.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.geometry instanceof BufferGeometry)) return;
    const g = o.geometry.clone();
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") g.deleteAttribute(key);
    }
    g.applyMatrix4(o.matrixWorld);
    // Position relative to the node's own origin, keeping world orientation and scale.
    g.translate(-position.x, -position.y, -position.z);
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push(g);
  });
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  try {
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged;
  } catch {
    return parts[0];
  }
}

/** Which way the head leans (the muzzle sticks out), snapped to a quarter turn, as a rotation to face +x. */
function knightTurn(g: BufferGeometry): number {
  g.computeBoundingBox();
  const box = g.boundingBox;
  if (!box) return 0;
  const cut = box.min.y + (box.max.y - box.min.y) * 0.55;
  const pos = g.attributes.position;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < cut) continue;
    sx += pos.getX(i);
    sz += pos.getZ(i);
  }
  if (Math.abs(sx) < 1e-6 && Math.abs(sz) < 1e-6) return 0;
  return Math.round(Math.atan2(sz, sx) / (Math.PI / 2)) * (Math.PI / 2);
}

function extract(scene: Object3D): Partial<PieceGeometries> | null {
  scene.updateMatrixWorld(true);
  const out: Partial<PieceGeometries> = {};
  for (const type of Object.keys(NAMES) as PieceSymbol[]) {
    const node = findNode(scene, NAMES[type]);
    const g = node ? bake(node) : null;
    if (g) out[type] = g;
  }
  const found = Object.values(out);
  if (found.length === 0) return null;

  // Keep the king near its contracted height even if the file was exported at another scale.
  const king = out.k;
  if (king) {
    king.computeBoundingBox();
    const h = king.boundingBox ? king.boundingBox.max.y - king.boundingBox.min.y : KING_HEIGHT;
    if (h > 0 && Math.abs(h - KING_HEIGHT) / KING_HEIGHT > 0.2) {
      const k = KING_HEIGHT / h;
      for (const g of found) g.scale(k, k, k);
    }
  }
  // The scene turns the knight with a fixed quarter turn, so bring it to face +x like the procedural one.
  if (out.n) out.n.rotateY(knightTurn(out.n));
  for (const g of found) {
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  return out;
}
