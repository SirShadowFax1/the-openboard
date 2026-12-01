import type { PieceSymbol } from "chess.js";
import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  SplineCurve,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A lathe profile point: [radius, height]. A square is 1 unit wide. */
type P = [number, number];

/** Points on an ellipse arc (angles in degrees, measured from the +radius axis). */
function arc(cr: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 10): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [Math.max(0, cr + rx * Math.cos(t)), cy + ry * Math.sin(t)];
  });
}

/** Quadratic bezier from a to c, pulled towards b. */
function bez(a: P, b: P, c: P, n = 10): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
  });
}

/** The shared plinth every piece stands on; ends at (0.25, 0.10). */
const FOOT: P[] = [[0, 0], ...arc(0.31, 0.045, 0.045, 0.045, -90, 90, 5), [0.28, 0.1], [0.25, 0.1]];

function lathe(points: P[]): BufferGeometry {
  const g = new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 56);
  return g.toNonIndexed();
}

function sphere(r: number, x: number, y: number, z: number): BufferGeometry {
  const g = new SphereGeometry(r, 20, 14).toNonIndexed();
  g.translate(x, y, z);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rotY = 0): BufferGeometry {
  const g = new BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  if (rotY) g.rotateY(rotY);
  return g;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function pawn(): BufferGeometry {
  return merge([
    lathe([
      ...FOOT,
      ...bez([0.25, 0.1], [0.11, 0.15], [0.1, 0.4], 9),
      [0.17, 0.42],
      [0.185, 0.45],
      [0.16, 0.475],
      [0.1, 0.49],
      ...arc(0, 0.63, 0.155, 0.155, -62, 90, 12),
    ]),
  ]);
}

function rook(): BufferGeometry {
  const parts = [
    lathe([
      ...FOOT,
      ...bez([0.25, 0.1], [0.13, 0.16], [0.15, 0.55], 9),
      [0.17, 0.58],
      [0.245, 0.605],
      [0.26, 0.64],
      [0.26, 0.74],
      [0.225, 0.76],
      [0, 0.76],
    ]),
  ];
  for (let i = 0; i < 6; i++) parts.push(box(0.125, 0.14, 0.085, 0, 0.8, 0.205, (i * Math.PI) / 3 + Math.PI / 6));
  return merge(parts);
}

function bishop(): BufferGeometry {
  return merge([
    lathe([
      ...FOOT,
      ...bez([0.25, 0.1], [0.1, 0.16], [0.08, 0.5], 10),
      [0.15, 0.52],
      [0.16, 0.55],
      [0.12, 0.575],
      [0.085, 0.585],
      ...arc(0, 0.85, 0.17, 0.27, -52, 90, 14),
    ]),
    sphere(0.06, 0, 1.13, 0),
  ]);
}

/** Queen and king share a crowned body; `top` is where the bowl ends. */
function crowned(height: number): P[] {
  return [
    ...FOOT,
    ...bez([0.25, 0.1], [0.11, 0.18], [0.09, height * 0.62], 12),
    [0.15, height * 0.62 + 0.02],
    [0.165, height * 0.62 + 0.05],
    [0.12, height * 0.62 + 0.08],
    [0.1, height * 0.62 + 0.1],
    ...bez([0.1, height * 0.62 + 0.1], [0.1, height * 0.62 + 0.22], [0.245, height - 0.04], 10),
    [0.265, height],
    [0.235, height + 0.025],
    [0.15, height + 0.005],
    [0, height - 0.01],
  ];
}

function queen(): BufferGeometry {
  const h = 1.0;
  const parts = [lathe(crowned(h)), sphere(0.075, 0, h + 0.07, 0)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(sphere(0.04, Math.cos(a) * 0.235, h + 0.035, Math.sin(a) * 0.235));
  }
  return merge(parts);
}

function king(): BufferGeometry {
  const h = 1.08;
  return merge([
    lathe(crowned(h)),
    box(0.075, 0.3, 0.075, 0, h + 0.17, 0),
    box(0.22, 0.075, 0.075, 0, h + 0.2, 0),
  ]);
}

/** The head is drawn facing +x; the scene turns it towards the opponent. */
function knight(): BufferGeometry {
  const outline = [
    [-0.2, 0.22],
    [-0.225, 0.45],
    [-0.2, 0.68],
    [-0.14, 0.88],
    [-0.1, 1.0],
    [-0.04, 1.13],
    [0.02, 1.02],
    [0.1, 0.97],
    [0.21, 0.82],
    [0.29, 0.67],
    [0.31, 0.58],
    [0.26, 0.525],
    [0.15, 0.55],
    [0.08, 0.5],
    [0.14, 0.38],
    [0.2, 0.22],
    [-0.2, 0.22],
  ].map(([x, y]) => new Vector2(x, y));
  const shape = new Shape(new SplineCurve(outline).getPoints(120));
  const head = new ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 1,
  });
  head.translate(0, 0, -0.07);
  // Ears: pinch the very top into two points by scaling thickness near the crown.
  const pos = head.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0.9) pos.setZ(i, pos.getZ(i) * (1 - Math.min(0.45, (y - 0.9) * 2.4)));
  }
  head.computeVertexNormals();
  return merge([
    lathe([...FOOT, ...bez([0.25, 0.1], [0.2, 0.15], [0.2, 0.25], 6), [0.18, 0.3], [0, 0.3]]),
    head.toNonIndexed(),
  ]);
}

export function createPieceGeometries(): Record<PieceSymbol, BufferGeometry> {
  return { p: pawn(), r: rook(), n: knight(), b: bishop(), q: queen(), k: king() };
}
