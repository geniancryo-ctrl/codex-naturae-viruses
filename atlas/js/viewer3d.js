// Unified zero-dependency WebGL2 3D specimen viewer for Codex Naturae
// Engine A: Real-time 360° planetary raymarcher (Exoplanets: all 29 worlds, incl. J1407b rings)
// Engine B: Cryo-EM, darkfield glass-gel & mineral crystal 3D mesh engine (Viruses 25, Bacteria 29, Minerals 25)
import { getSpecimen3DPreset } from './presets3d.js?v=10';

const DEG = Math.PI / 180;

function mulberry32(seed) {
  let a = (seed * 9301 + 49297) | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Vector math
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
const vNorm = (a) => {
  const l = vLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const vLerp = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const vClamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function basisFromY(up) {
  const y = vNorm(up);
  const ref = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = vNorm(vCross(ref, y));
  const z = vNorm(vCross(x, y));
  return [x, y, z];
}

function basisFromZ(fwd) {
  const z = vNorm(fwd);
  const ref = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = vNorm(vCross(ref, z));
  const y = vNorm(vCross(z, x));
  return [x, y, z];
}

function mat3FromYawPitch(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return new Float32Array([
    cy,       sp * sy, -cp * sy,
    0,        cp,       sp,
    sy,      -sp * cy,  cp * cy,
  ]);
}

function mat3TransposeFromYawPitch(yaw, pitch) {
  const cy = Math.cos(-yaw), sy = Math.sin(-yaw);
  const cp = Math.cos(-pitch), sp = Math.sin(-pitch);
  return new Float32Array([
    cy,         0,    sy,
    sp * sy,   cp,   -sp * cy,
    -cp * sy,  sp,    cp * cy,
  ]);
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4ModelView(yaw, pitch, camDist) {
  const r = mat3FromYawPitch(yaw, pitch);
  return new Float32Array([
    r[0], r[1], r[2], 0,
    r[3], r[4], r[5], 0,
    r[6], r[7], r[8], 0,
    0,    0,   -camDist, 1,
  ]);
}

function mat4Identity() {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
    out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4TRS(pos, yaw = 0, pitch = 0, roll = 0, scale = 1) {
  const sx = Array.isArray(scale) ? scale[0] : scale;
  const sy = Array.isArray(scale) ? scale[1] : scale;
  const sz = Array.isArray(scale) ? scale[2] : scale;
  const cy = Math.cos(yaw), syw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) * Rx(pitch) * Rz(roll)
  const r00 = cy * cr + syw * sp * sr;
  const r10 = cp * sr;
  const r20 = -syw * cr + cy * sp * sr;
  const r01 = -cy * sr + syw * sp * cr;
  const r11 = cp * cr;
  const r21 = syw * sr + cy * sp * cr;
  const r02 = syw * cp;
  const r12 = -sp;
  const r22 = cy * cp;
  return new Float32Array([
    r00 * sx, r10 * sx, r20 * sx, 0,
    r01 * sy, r11 * sy, r21 * sy, 0,
    r02 * sz, r12 * sz, r22 * sz, 0,
    pos[0],   pos[1],   pos[2],   1,
  ]);
}

function mat4FromBasis(pos, axes, scale = 1) {
  const sx = Array.isArray(scale) ? scale[0] : scale;
  const sy = Array.isArray(scale) ? scale[1] : scale;
  const sz = Array.isArray(scale) ? scale[2] : scale;
  const [x, y, z] = axes;
  return new Float32Array([
    x[0] * sx, x[1] * sx, x[2] * sx, 0,
    y[0] * sy, y[1] * sy, y[2] * sy, 0,
    z[0] * sz, z[1] * sz, z[2] * sz, 0,
    pos[0],    pos[1],    pos[2],    1,
  ]);
}

function fibSphereDirs(count) {
  const dirs = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    dirs.push([Math.cos(theta) * rad, y, Math.sin(theta) * rad]);
  }
  return dirs;
}

function xform(p, axes, offset = [0, 0, 0]) {
  return [
    offset[0] + axes[0][0] * p[0] + axes[1][0] * p[1] + axes[2][0] * p[2],
    offset[1] + axes[0][1] * p[0] + axes[1][1] * p[1] + axes[2][1] * p[2],
    offset[2] + axes[0][2] * p[0] + axes[1][2] * p[1] + axes[2][2] * p[2],
  ];
}

function xformN(n, axes) {
  return vNorm([
    axes[0][0] * n[0] + axes[1][0] * n[1] + axes[2][0] * n[2],
    axes[0][1] * n[0] + axes[1][1] * n[1] + axes[2][1] * n[2],
    axes[0][2] * n[0] + axes[1][2] * n[1] + axes[2][2] * n[2],
  ]);
}

function eulerAxes(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return [
    [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz],
    [-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz],
    [sy * cx, -sx, cy * cx],
  ];
}

function getIcosaData() {
  const t = (1 + Math.sqrt(5)) / 2;
  const verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(vNorm);
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { verts, faces };
}

// ============================================================
// MESH BUILDER (13 floats/vertex: pos3, norm3, col3, mat4)
// mat4 = [rough, metal, alpha, styleFlag]
// styleFlag:
//   0 = cryo-EM sculpted organic/ceramic (pebble bump + cavity AO)
//   1 = darkfield translucent glass-gel membrane (view-dependent alpha + crisp Fresnel)
//   2 = crystal / mineral / pyrite metallic
//   5 = cryo-EM brushed metallic pewter / capsid
//   6 = Dengue herringbone parquet E-protein sphere
//   7 = darkfield luminous internal organelle / pearl / endospore / flagellum
// ============================================================
class MeshBuilder {
  constructor() {
    this.opaque = [];
    this.translucent = [];
  }

  _bucket(alpha) {
    return alpha < 0.99 ? this.translucent : this.opaque;
  }

  _pushVert(arr, p, n, c, m) {
    arr.push(
      p[0], p[1], p[2],
      n[0], n[1], n[2],
      c[0], c[1], c[2],
      m[0], m[1], m[2], m[3],
    );
  }

  addTri(p0, p1, p2, n0, n1, n2, c0, c1, c2, mat, flat = false) {
    const arr = this._bucket(mat[2]);
    let fn = null;
    if (flat || !n0 || !n1 || !n2) {
      fn = vNorm(vCross(vSub(p1, p0), vSub(p2, p0)));
    }
    this._pushVert(arr, p0, flat ? fn : (n0 || fn), c0, mat);
    this._pushVert(arr, p1, flat ? fn : (n1 || fn), c1, mat);
    this._pushVert(arr, p2, flat ? fn : (n2 || fn), c2, mat);
  }

  addQuad(p0, p1, p2, p3, n0, n1, n2, n3, col, mat, flat = false) {
    this.addTri(p0, p1, p2, n0, n1, n2, col, col, col, mat, flat);
    this.addTri(p0, p2, p3, n0, n2, n3, col, col, col, mat, flat);
  }

  addSphere(center, radius, color, mat, segU = 16, segV = 12, opts = {}) {
    const r = Array.isArray(radius) ? radius : [radius, radius, radius];
    const disp = opts.displace || null;
    const colFn = opts.colorFn || null;
    const axes = opts.axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const flat = Boolean(opts.flat);
    const phiMax = opts.phiMax ?? Math.PI * 2;
    const phiStart = opts.phiStart ?? 0;

    const grid = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const theta = v * Math.PI;
      const st = Math.sin(theta), ct = Math.cos(theta);
      const row = [];
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const phi = phiStart + u * phiMax;
        const cp = Math.cos(phi), sp = Math.sin(phi);
        const dir = [st * cp, ct, st * sp];
        const mult = disp ? disp(dir, u, v) : 1.0;
        const lp = [dir[0] * r[0] * mult, dir[1] * r[1] * mult, dir[2] * r[2] * mult];
        const ln = vNorm([dir[0] / (r[0] || 1), dir[1] / (r[1] || 1), dir[2] / (r[2] || 1)]);
        const wp = xform(lp, axes, center);
        const wn = xformN(ln, axes);
        const cc = colFn ? colFn(dir, wp, u, v) : color;
        row.push({ p: wp, n: wn, c: cc });
      }
      grid.push(row);
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = grid[iv][iu];
        const b = grid[iv + 1][iu];
        const c = grid[iv + 1][iu + 1];
        const d = grid[iv][iu + 1];
        this.addTri(a.p, c.p, b.p, a.n, c.n, b.n, a.c, c.c, b.c, mat, flat);
        this.addTri(a.p, d.p, c.p, a.n, d.n, c.n, a.c, d.c, c.c, mat, flat);
      }
    }
  }

  addIcosahedron(center, radius, color, mat, opts = {}) {
    const { verts: baseV, faces: baseF } = getIcosaData();
    let verts = baseV.slice();
    let faces = baseF.slice();
    const detail = opts.detail || 0;
    for (let d = 0; d < detail; d++) {
      const midCache = new Map();
      const getMid = (i0, i1) => {
        const key = i0 < i1 ? `${i0}_${i1}` : `${i1}_${i0}`;
        if (midCache.has(key)) return midCache.get(key);
        const m = vNorm(vAdd(verts[i0], verts[i1]));
        verts.push(m);
        const idx = verts.length - 1;
        midCache.set(key, idx);
        return idx;
      };
      const nf = [];
      for (const [a, b, c] of faces) {
        const ab = getMid(a, b), bc = getMid(b, c), ca = getMid(c, a);
        nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      faces = nf;
    }
    const sx = opts.scale ? opts.scale[0] : radius;
    const sy = opts.scale ? opts.scale[1] : radius * (opts.elongateY || 1);
    const sz = opts.scale ? opts.scale[2] : radius;
    const axes = opts.axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const flat = opts.flat !== false;
    const colFn = opts.colorFn || null;
    for (const [i0, i1, i2] of faces) {
      const d0 = verts[i0], d1 = verts[i1], d2 = verts[i2];
      const p0 = xform([d0[0] * sx, d0[1] * sy, d0[2] * sz], axes, center);
      const p1 = xform([d1[0] * sx, d1[1] * sy, d1[2] * sz], axes, center);
      const p2 = xform([d2[0] * sx, d2[1] * sy, d2[2] * sz], axes, center);
      const n0 = xformN(d0, axes), n1 = xformN(d1, axes), n2 = xformN(d2, axes);
      const c0 = colFn ? colFn(d0) : color;
      const c1 = colFn ? colFn(d1) : color;
      const c2 = colFn ? colFn(d2) : color;
      this.addTri(p0, p1, p2, n0, n1, n2, c0, c1, c2, mat, flat);
    }
    return verts.map((d) => xform([d[0] * sx, d[1] * sy, d[2] * sz], axes, center));
  }

  // Dense cryo-EM beaded icosahedral capsid (matches T4, Lambda, Adenovirus, Mimivirus, ASFV!)
  addBeadedIcosahedron(center, radius, cDark, cLight, matCore, matBead, opts = {}) {
    const subdiv = opts.subdiv || 4;
    const elongateY = opts.elongateY || 1.0;
    const beadR = opts.beadR || (radius * 0.64 / subdiv);
    const axes = opts.axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const { verts, faces } = getIcosaData();

    // Slightly inset faceted core so dark crevices show richly between capsomeres
    this.addIcosahedron(center, radius * 0.96, cDark, matCore, { elongateY, axes, flat: true });

    // Barycentric lattice across all 20 flat triangular faces, deduped
    const seen = new Set();
    const beadList = [];
    const scaleP = (p) => [p[0] * radius, p[1] * radius * elongateY, p[2] * radius];
    for (const [i0, i1, i2] of faces) {
      const a = verts[i0], b = verts[i1], c = verts[i2];
      for (let i = 0; i <= subdiv; i++) {
        for (let j = 0; j <= subdiv - i; j++) {
          const k = subdiv - i - j;
          const u = i / subdiv, v = j / subdiv, w = k / subdiv;
          // Keep flat planar icosahedral facets crisp rather than puffing into a sphere!
          const pRaw = [
            a[0] * u + b[0] * v + c[0] * w,
            a[1] * u + b[1] * v + c[1] * w,
            a[2] * u + b[2] * v + c[2] * w,
          ];
          const key = `${Math.round(pRaw[0] * 100)}_${Math.round(pRaw[1] * 100)}_${Math.round(pRaw[2] * 100)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const isVertex = (i === subdiv || j === subdiv || k === subdiv);
          const isEdge = (i === 0 || j === 0 || k === 0);
          beadList.push({ p: xform(scaleP(pRaw), axes, center), isVertex, isEdge });
        }
      }
    }

    for (const item of beadList) {
      const col = item.isVertex ? vLerp(cLight, [0.95, 0.97, 0.99], 0.25) : (item.isEdge ? vLerp(cDark, cLight, 0.72) : vLerp(cDark, cLight, 0.45));
      const r = beadR * (item.isVertex ? 1.12 : (item.isEdge ? 1.02 : 0.96));
      this.addSphere(item.p, r, col, matBead, 6, 4);
    }
    return beadList;
  }

  // Watertight thick-walled 3D spherical cutaway facing +Z (HSV-1, HBV, HIV-1)
  addCutawayShell(center, rOuter, rInner, cOuter, cRim, cInner, matOuter, matRim, matInner, opts = {}) {
    const cutAngle = opts.cutAngle ?? 0.92; // opening half-angle from +Z
    const segA = opts.segA || 16;
    const segP = opts.segP || 32;
    const axes = opts.axes || basisFromZ(opts.facing || [0, 0, 1]);
    const scaleY = opts.scaleY || 1.0;

    const ptOf = (r, alpha, phi) => {
      const sa = Math.sin(alpha), ca = Math.cos(alpha);
      const lp = [r * sa * Math.cos(phi), r * sa * Math.sin(phi) * scaleY, r * ca];
      const ln = vNorm([sa * Math.cos(phi), sa * Math.sin(phi) / scaleY, ca]);
      return { p: xform(lp, axes, center), n: xformN(ln, axes) };
    };

    // Outer & inner domes
    const outerGrid = [];
    const innerGrid = [];
    for (let ia = 0; ia <= segA; ia++) {
      const alpha = cutAngle + (ia / segA) * (Math.PI - cutAngle);
      const oRow = [], iRow = [];
      for (let ip = 0; ip <= segP; ip++) {
        const phi = (ip / segP) * Math.PI * 2;
        oRow.push(ptOf(rOuter, alpha, phi));
        iRow.push(ptOf(rInner, alpha, phi));
      }
      outerGrid.push(oRow);
      innerGrid.push(iRow);
    }

    for (let ia = 0; ia < segA; ia++) {
      for (let ip = 0; ip < segP; ip++) {
        const a = outerGrid[ia][ip], b = outerGrid[ia + 1][ip], c = outerGrid[ia + 1][ip + 1], d = outerGrid[ia][ip + 1];
        this.addTri(a.p, b.p, c.p, a.n, b.n, c.n, cOuter, cOuter, cOuter, matOuter, false);
        this.addTri(a.p, c.p, d.p, a.n, c.n, d.n, cOuter, cOuter, cOuter, matOuter, false);

        const ia0 = innerGrid[ia][ip], ib0 = innerGrid[ia + 1][ip], ic0 = innerGrid[ia + 1][ip + 1], id0 = innerGrid[ia][ip + 1];
        const ni = (n) => vScale(n, -1);
        this.addTri(ia0.p, ic0.p, ib0.p, ni(ia0.n), ni(ic0.n), ni(ib0.n), cInner, cInner, cInner, matInner, false);
        this.addTri(ia0.p, id0.p, ic0.p, ni(ia0.n), ni(id0.n), ni(ic0.n), cInner, cInner, cInner, matInner, false);
      }
    }

    // Thick flat layered cross-section ring at cutAngle
    const rimNorm = xformN([0, 0, 1], axes);
    const rMid = (rOuter + rInner) * 0.5;
    for (let ip = 0; ip < segP; ip++) {
      const phi0 = (ip / segP) * Math.PI * 2;
      const phi1 = ((ip + 1) / segP) * Math.PI * 2;
      const o0 = ptOf(rOuter, cutAngle, phi0).p;
      const o1 = ptOf(rOuter, cutAngle, phi1).p;
      const m0 = ptOf(rMid, cutAngle, phi0).p;
      const m1 = ptOf(rMid, cutAngle, phi1).p;
      const i0 = ptOf(rInner, cutAngle, phi0).p;
      const i1 = ptOf(rInner, cutAngle, phi1).p;
      // Outer lipid band + brighter inner tegument band
      this.addQuad(m0, o0, o1, m1, rimNorm, rimNorm, rimNorm, rimNorm, cRim, matRim, true);
      const cBand = vLerp(cRim, [0.95, 0.90, 0.72], 0.35);
      this.addQuad(i0, m0, m1, i1, rimNorm, rimNorm, rimNorm, rimNorm, cBand, matRim, true);
    }

    return { axes, cutAngle };
  }

  // 5-lobed HPV / PhiX174 pentameric rosette around a recessed central dimple
  addRosette(center, normal, radius, cLobe, cDimple, mat) {
    const [bx, , bz] = basisFromY(normal);
    const yN = vNorm(normal);
    this.addSphere(vAdd(center, vScale(yN, -radius * 0.14)), radius * 0.38, cDimple, mat, 6, 4);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const off = vAdd(vScale(bx, Math.cos(a) * radius * 0.58), vScale(bz, Math.sin(a) * radius * 0.58));
      this.addSphere(vAdd(center, off), radius * 0.42, cLobe, mat, 6, 5);
    }
  }

  // Circular raised pore ring around dark recessed cup (Rotavirus / Norovirus)
  addPoreRing(center, normal, radius, cRim, cHole, mat) {
    this.addTorus(center, normal, radius * 0.62, radius * 0.32, cRim, mat, 10, 6);
    this.addSphere(vAdd(center, vScale(vNorm(normal), -radius * 0.25)), radius * 0.46, cHole, mat, 6, 4);
  }

  addTube(points, radii, colorOrFn, mat, sides = 12, opts = {}) {
    if (points.length < 2) return;
    const flat = Boolean(opts.flat);
    const roundCaps = Boolean(opts.roundCaps);
    const capStart = roundCaps ? false : (opts.capStart !== false);
    const capEnd = roundCaps ? false : (opts.capEnd !== false);

    let pts = points;
    const rawRadAt = (idx, total) => {
      if (typeof radii === 'function') return radii(idx / Math.max(1, total - 1));
      return Array.isArray(radii) ? radii[idx] : radii;
    };
    let radsArr = points.map((_, i) => rawRadAt(i, points.length));
    let srcIdx = points.map((_, i) => i / Math.max(1, points.length - 1));

    if (roundCaps) {
      const rStart = radsArr[0];
      const rEnd = radsArr[radsArr.length - 1];
      const t0 = vNorm(vSub(pts[1], pts[0]));
      const tE = vNorm(vSub(pts[pts.length - 1], pts[pts.length - 2]));
      const headPts = [], headR = [], headU = [];
      for (let k = 4; k >= 1; k--) {
        const th = (k / 4) * (Math.PI * 0.5);
        headPts.push(vAdd(pts[0], vScale(t0, -Math.sin(th) * rStart)));
        headR.push(Math.max(0.002, Math.cos(th) * rStart));
        headU.push(0);
      }
      const tailPts = [], tailR = [], tailU = [];
      for (let k = 1; k <= 4; k++) {
        const th = (k / 4) * (Math.PI * 0.5);
        tailPts.push(vAdd(pts[pts.length - 1], vScale(tE, Math.sin(th) * rEnd)));
        tailR.push(Math.max(0.002, Math.cos(th) * rEnd));
        tailU.push(1);
      }
      pts = [...headPts, ...pts, ...tailPts];
      radsArr = [...headR, ...radsArr, ...tailR];
      srcIdx = [...headU, ...srcIdx, ...tailU];
    }

    const nPts = pts.length;
    const radOf = (i) => radsArr[i];
    const colOf = (i, ang) =>
      typeof colorOrFn === 'function' ? colorOrFn(srcIdx[i], ang, i) : colorOrFn;

    const rings = [];
    let [prevN] = basisFromY(vNorm(vSub(pts[1], pts[0])));
    for (let i = 0; i < nPts; i++) {
      const tVec =
        i === 0
          ? vNorm(vSub(pts[1], pts[0]))
          : i === nPts - 1
            ? vNorm(vSub(pts[i], pts[i - 1]))
            : vNorm(vSub(pts[i + 1], pts[i - 1]));
      let nVec = vSub(prevN, vScale(tVec, vDot(prevN, tVec)));
      if (vLen(nVec) < 1e-4) [nVec] = basisFromY(tVec);
      else nVec = vNorm(nVec);
      const bVec = vNorm(vCross(tVec, nVec));
      prevN = nVec;

      const r = radOf(i);
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const dir = vAdd(vScale(nVec, Math.cos(ang)), vScale(bVec, Math.sin(ang)));
        const p = vAdd(pts[i], vScale(dir, r));
        ring.push({ p, n: dir, c: colOf(i, ang) });
      }
      rings.push({ ring, tVec, center: pts[i] });
    }

    for (let i = 0; i < nPts - 1; i++) {
      const r0 = rings[i].ring, r1 = rings[i + 1].ring;
      for (let s = 0; s < sides; s++) {
        const a = r0[s], b = r1[s], c = r1[s + 1], d = r0[s + 1];
        this.addTri(a.p, c.p, b.p, a.n, c.n, b.n, a.c, c.c, b.c, mat, flat);
        this.addTri(a.p, d.p, c.p, a.n, d.n, c.n, a.c, d.c, c.c, mat, flat);
      }
    }

    if (capStart && radOf(0) > 1e-4) {
      const r0 = rings[0];
      const nCap = vScale(r0.tVec, -1);
      const cc = colOf(0, 0);
      for (let s = 0; s < sides; s++) {
        this.addTri(r0.center, r0.ring[s + 1].p, r0.ring[s].p, nCap, nCap, nCap, cc, r0.ring[s + 1].c, r0.ring[s].c, mat, true);
      }
    }
    if (capEnd && radOf(nPts - 1) > 1e-4) {
      const rL = rings[nPts - 1];
      const nCap = rL.tVec;
      const cc = colOf(nPts - 1, 0);
      for (let s = 0; s < sides; s++) {
        this.addTri(rL.center, rL.ring[s].p, rL.ring[s + 1].p, nCap, nCap, nCap, cc, rL.ring[s].c, rL.ring[s + 1].c, mat, true);
      }
    }
  }

  addCapsule(p0, p1, r0, r1, color, mat, sides = 14, capSegs = 5, colFn = null) {
    const dir = vSub(p1, p0);
    const len = vLen(dir) || 1;
    const mid = vScale(vAdd(p0, p1), 0.5);
    const axes = basisFromY(dir);
    const pts = [];
    const rads = [];
    for (let i = 0; i < capSegs; i++) {
      const t = (i / capSegs) * (Math.PI / 2);
      pts.push(xform([0, -len * 0.5 - Math.cos(t) * r0, 0], axes, mid));
      rads.push(Math.max(0.002, Math.sin(t) * r0));
    }
    const bodySegs = 5;
    for (let i = 0; i <= bodySegs; i++) {
      const u = i / bodySegs;
      pts.push(xform([0, -len * 0.5 + u * len, 0], axes, mid));
      rads.push(r0 + (r1 - r0) * u);
    }
    for (let i = 1; i <= capSegs; i++) {
      const t = (i / capSegs) * (Math.PI / 2);
      pts.push(xform([0, len * 0.5 + Math.sin(t) * r1, 0], axes, mid));
      rads.push(Math.max(0.002, Math.cos(t) * r1));
    }
    this.addTube(pts, rads, colFn || color, mat, sides, { capStart: false, capEnd: false });
  }

  addPrism(sides, rBot, rTop, height, axes, offset, color, mat, opts = {}) {
    const tipTop = opts.tipTop || 0;
    const tipBot = opts.tipBot || 0;
    const colTop = opts.colorTop || color;
    const colBot = opts.colorBot || color;
    const ringBot = [], ringTop = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      ringBot.push(xform([Math.cos(a) * rBot, -height * 0.5, Math.sin(a) * rBot], axes, offset));
      ringTop.push(xform([Math.cos(a) * rTop, height * 0.5, Math.sin(a) * rTop], axes, offset));
    }
    for (let i = 0; i < sides; i++) {
      const ni = (i + 1) % sides;
      this.addTri(ringBot[i], ringTop[i], ringTop[ni], null, null, null, colBot, colTop, colTop, mat, true);
      this.addTri(ringBot[i], ringTop[ni], ringBot[ni], null, null, null, colBot, colTop, colBot, mat, true);
    }
    const cTop = xform([0, height * 0.5 + tipTop, 0], axes, offset);
    const cBot = xform([0, -height * 0.5 - tipBot, 0], axes, offset);
    for (let i = 0; i < sides; i++) {
      const ni = (i + 1) % sides;
      this.addTri(ringTop[i], cTop, ringTop[ni], null, null, null, colTop, colTop, colTop, mat, true);
      this.addTri(ringBot[ni], cBot, ringBot[i], null, null, null, colBot, colBot, colBot, mat, true);
    }
  }

  addCube(sizeVec, axes, offset, color, mat) {
    const [sx, sy, sz] = sizeVec.map((v) => v * 0.5);
    const v = [
      [-sx, -sy, -sz], [sx, -sy, -sz], [sx, sy, -sz], [-sx, sy, -sz],
      [-sx, -sy, sz],  [sx, -sy, sz],  [sx, sy, sz],  [-sx, sy, sz],
    ].map((p) => xform(p, axes, offset));
    const faces = [
      [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6],
      [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4],
    ];
    for (const [a, b, c, d] of faces) {
      this.addQuad(v[a], v[b], v[c], v[d], null, null, null, null, color, mat, true);
    }
  }

  addOctahedron(rx, ry, rz, axes, offset, color, mat) {
    const top = xform([0, ry, 0], axes, offset);
    const bot = xform([0, -ry, 0], axes, offset);
    const ring = [
      xform([rx, 0, 0], axes, offset),
      xform([0, 0, rz], axes, offset),
      xform([-rx, 0, 0], axes, offset),
      xform([0, 0, -rz], axes, offset),
    ];
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      this.addTri(ring[i], top, ring[ni], null, null, null, color, color, color, mat, true);
      this.addTri(ring[ni], bot, ring[i], null, null, null, color, color, color, mat, true);
    }
  }

  addTorus(center, axis, R, r, color, mat, segU = 22, segV = 8) {
    const axes = basisFromY(axis);
    const grid = [];
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const row = [];
      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const lp = [(R + r * cv) * cu, r * sv, (R + r * cv) * su];
        const ln = [cv * cu, sv, cv * su];
        row.push({ p: xform(lp, axes, center), n: xformN(ln, axes) });
      }
      grid.push(row);
    }
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = grid[iu][iv], b = grid[iu + 1][iv], c = grid[iu + 1][iv + 1], d = grid[iu][iv + 1];
        this.addTri(a.p, c.p, b.p, a.n, c.n, b.n, color, color, color, mat, false);
        this.addTri(a.p, d.p, c.p, a.n, d.n, c.n, color, color, color, mat, false);
      }
    }
  }

  addRhombohedron(sizeVec, axes, offset, color, mat, skew = 0.34) {
    const [sx, sy, sz] = sizeVec.map((v) => v * 0.5);
    const v = [
      [-sx - skew * sy, -sy, -sz - skew * sz * 0.5],
      [ sx - skew * sy, -sy, -sz - skew * sz * 0.5],
      [ sx + skew * sy,  sy, -sz + skew * sz * 0.5],
      [-sx + skew * sy,  sy, -sz + skew * sz * 0.5],
      [-sx - skew * sy, -sy,  sz - skew * sz * 0.5],
      [ sx - skew * sy, -sy,  sz - skew * sz * 0.5],
      [ sx + skew * sy,  sy,  sz + skew * sz * 0.5],
      [-sx + skew * sy,  sy,  sz + skew * sz * 0.5],
    ].map((p) => xform(p, axes, offset));
    const faces = [
      [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6],
      [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4],
    ];
    for (const [a, b, c, d] of faces) {
      this.addQuad(v[a], v[b], v[c], v[d], null, null, null, null, color, mat, true);
    }
  }

  addRockBase(center, radiusVec, seed, color, mat, segU = 14, segV = 9) {
    const p1 = seed * 0.73, p2 = seed * 1.19;
    this.addSphere(center, radiusVec, color, mat, segU, segV, {
      flat: true,
      displace: (d) => (
        1.0
        + 0.14 * Math.sin(d[0] * 4.7 + p1) * Math.cos(d[2] * 3.9 - p2)
        + 0.10 * Math.cos(d[1] * 5.2 + d[0] * 3.1 + p2)
        + (d[1] < -0.35 ? -0.18 * (-d[1] - 0.35) : 0)
      ),
      colorFn: (d) => {
        const shade = vClamp(0.76 + 0.34 * Math.sin(d[0] * 5.5 + d[2] * 4.3 + p1) + d[1] * 0.16, 0.55, 1.12);
        return [color[0] * shade, color[1] * shade, color[2] * shade];
      },
    });
  }

  finalize(targetRadius = 0.94) {
    const all = [this.opaque, this.translucent];
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const arr of all) {
      for (let i = 0; i < arr.length; i += 13) {
        const x = arr[i], y = arr[i + 1], z = arr[i + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let maxR = 0.001;
    for (const arr of all) {
      for (let i = 0; i < arr.length; i += 13) {
        const d = Math.hypot(arr[i] - cx, arr[i + 1] - cy, arr[i + 2] - cz);
        if (d > maxR) maxR = d;
      }
    }
    const s = targetRadius / maxR;
    for (const arr of all) {
      for (let i = 0; i < arr.length; i += 13) {
        arr[i] = (arr[i] - cx) * s;
        arr[i + 1] = (arr[i + 1] - cy) * s;
        arr[i + 2] = (arr[i + 2] - cz) * s;
      }
    }
    return {
      opaque: new Float32Array(this.opaque),
      translucent: new Float32Array(this.translucent),
      norm: { cx, cy, cz, s },
    };
  }
}

// ============================================================
// VIRUS PLATE-MATCHED 3D BUILDERS (All 25 species)
// ============================================================
function buildVirusMesh(p) {
  const m = new MeshBuilder();
  const rng = mulberry32(p.seed * 37 + 13);
  const { c1, c2, c3, form } = p;
  const matCryo = [0.64, 0.04, 1.0, 0];     // matte pebbled cryo-EM organic
  const matBead = [0.50, 0.14, 1.0, 0];     // sculpted subunit bead
  const matMetal = [0.30, 0.62, 1.0, 5];    // brushed cryo-pewter metallic
  const matRim = [0.68, 0.06, 1.0, 0];      // thick cutaway cross-section rim
  const matDark = [0.85, 0.02, 1.0, 0];     // recessed cavity interior
  const darkCav = vScale(c1, 0.28);

  if (form === 'phageT4') {
    // Prolate beaded icosahedral head (~162 cryo-pewter capsomeres!)
    m.addBeadedIcosahedron([0, 0.60, 0], 0.34, c1, c2, matMetal, matMetal, { subdiv: 4, elongateY: 1.28, beadR: 0.044 });
    // Collar discs & neck
    m.addTorus([0, 0.18, 0], [0, 1, 0], 0.14, 0.026, c3, matMetal, 18, 6);
    m.addTorus([0, 0.13, 0], [0, 1, 0], 0.125, 0.022, c2, matMetal, 18, 6);
    // 16-ring tightly stacked coiled contractile sheath
    for (let i = 0; i < 16; i++) {
      const y = 0.09 - i * 0.046;
      const rr = 0.105 + (i % 2) * 0.012;
      m.addTorus([0, y, 0], [0, 1, 0], rr, 0.025, vLerp(c1, c3, (i % 3) * 0.35 + 0.25), matMetal, 18, 6);
    }
    m.addPrism(6, 0.085, 0.085, 0.78, eulerAxes(0, 0, 0), [0, -0.26, 0], c1, matMetal);
    // Mechanical hexagonal baseplate + 6 short pins + 6 articulated multi-segment legs
    m.addPrism(6, 0.18, 0.15, 0.07, eulerAxes(0, 0, 0), [0, -0.66, 0], c2, matMetal);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      const ca = Math.cos(a), sa = Math.sin(a);
      m.addCapsule([ca * 0.13, -0.69, sa * 0.13], [ca * 0.16, -0.82, sa * 0.16], 0.015, 0.008, c3, matMetal, 6, 2);
      const p0 = [ca * 0.16, -0.64, sa * 0.16];
      const p1 = [ca * 0.48, -0.24, sa * 0.48];
      const p2 = [ca * 0.76, -0.78, sa * 0.76];
      const p3 = [ca * 0.80, -0.88, sa * 0.80];
      m.addTube([p0, p1, p2, p3], [0.018, 0.016, 0.013, 0.010], c2, matMetal, 8);
      m.addSphere(p1, 0.026, c3, matMetal, 8, 6);
    }
  } else if (form === 'phageLambda') {
    m.addBeadedIcosahedron([0, 0.60, 0], 0.34, c1, c2, matCryo, matBead, { subdiv: 4, beadR: 0.044 });
    m.addTorus([0, 0.26, 0], [0, 1, 0], 0.09, 0.024, c3, matBead, 14, 6);
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      pts.push([Math.sin(t * Math.PI * 2.2) * 0.17, 0.25 - t * 1.05, Math.cos(t * Math.PI * 1.4) * 0.09]);
    }
    m.addTube(pts, (t) => 0.036 + Math.sin(t * 68) * 0.009, (t) => vLerp(c1, c3, 0.4 + 0.5 * Math.sin(t * 68)), matBead, 10);
    const tip = pts[pts.length - 1];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const fp = [tip, vAdd(tip, [Math.cos(a) * 0.18, -0.10, Math.sin(a) * 0.18]), vAdd(tip, [Math.cos(a) * 0.28, -0.26, Math.sin(a) * 0.28])];
      m.addTube(fp, [0.012, 0.009, 0.006], c3, matBead, 6);
    }
  } else if (form === 'phiX174') {
    m.addSphere([0, 0, 0], 0.54, c1, matCryo, 28, 20, {
      displace: (d) => 1.0 + 0.09 * Math.sin(d[0] * 14) * Math.cos(d[1] * 14) + 0.06 * Math.sin(d[2] * 18),
      colorFn: (d) => vLerp(c1, c2, vClamp(0.5 + 0.5 * Math.sin(d[0] * 12 + d[2] * 12))),
    });
    for (const d of fibSphereDirs(12)) {
      m.addRosette(vScale(d, 0.56), d, 0.20, c3, c1, matBead);
      m.addCapsule(vScale(d, 0.50), vScale(d, 0.66), 0.08, 0.06, c2, matBead, 8, 2);
    }
  } else if (form === 'm13Filament') {
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      pts.push([(t - 0.5) * 1.56, Math.sin(t * Math.PI * 2.0) * 0.34, Math.cos(t * Math.PI * 1.6) * 0.16]);
    }
    m.addTube(pts, 0.056, c1, matCryo, 10);
    // Overlapping shingled helical coat scales
    for (let i = 1; i < pts.length - 1; i++) {
      const tg = vNorm(vSub(pts[i + 1], pts[i - 1]));
      const [bx, , bz] = basisFromY(tg);
      for (let k = 0; k < 4; k++) {
        const a = i * 0.55 + (k / 4) * Math.PI * 2;
        const off = vAdd(vScale(bx, Math.cos(a) * 0.060), vScale(bz, Math.sin(a) * 0.060));
        const p0 = vAdd(pts[i], off);
        m.addCapsule(vAdd(p0, vScale(tg, -0.024)), vAdd(p0, vScale(tg, 0.024)), 0.026, 0.020, vLerp(c2, c3, (k % 2) * 0.65), matBead, 6, 2);
      }
    }
  } else if (form === 'adenovirus') {
    m.addBeadedIcosahedron([0, 0, 0], 0.50, c1, c2, matCryo, matBead, { subdiv: 4, beadR: 0.062 });
    const { verts } = getIcosaData();
    for (const d of verts) {
      m.addCapsule(vScale(d, 0.48), vScale(d, 0.90), 0.020, 0.015, c3, matMetal, 7, 2);
      m.addSphere(vScale(d, 0.94), 0.058, c3, matBead, 8, 6);
    }
  } else if (form === 'mimivirus') {
    m.addBeadedIcosahedron([0, 0, 0], 0.54, c1, c2, matCryo, matBead, { subdiv: 3, beadR: 0.078 });
    // Iconic 5-pointed star stargate crease on top-front face
    const stDir = vNorm([0.12, 0.48, 0.86]);
    const stAx = basisFromY(stDir);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const tip = xform([Math.cos(a) * 0.30, 0, Math.sin(a) * 0.30], stAx, vScale(stDir, 0.52));
      m.addCapsule(vScale(stDir, 0.54), tip, 0.032, 0.010, darkCav, matDark, 6, 1);
    }
    // Dense radiating olive-gold hair fibril halo
    for (const d of fibSphereDirs(180)) {
      if (vDot(d, stDir) > 0.85) continue;
      m.addCapsule(vScale(d, 0.50), vScale(d, 0.72 + rng() * 0.14), 0.011, 0.004, vLerp(c2, c3, 0.6 + rng() * 0.35), matCryo, 4, 1);
    }
  } else if (form === 'pandoravirus') {
    // Sculpted bronze-verdigris ovoid amphora with marbled cutaway window facing front
    m.addCutawayShell([0, 0, 0], 0.58, 0.46, c1, c2, vLerp(c3, c1, 0.35), matCryo, matRim, matCryo, {
      cutAngle: 0.78, scaleY: 1.38, segA: 16, segP: 28, facing: [0, 0, 1],
    });
    // Marbled verdigris/copper internal core blob
    m.addSphere([0, -0.02, -0.08], [0.42, 0.58, 0.36], c3, matCryo, 22, 16, {
      displace: (d) => 1.0 + 0.08 * Math.sin(d[0] * 10 + d[1] * 8),
      colorFn: (d) => vLerp(c3, c2, vClamp(0.45 + 0.55 * Math.sin(d[0] * 8 + d[1] * 6 - d[2] * 7))),
    });
    // Apical pore rim at top
    m.addTorus([0, 0.74, 0], [0, 1, 0], 0.13, 0.048, c2, matRim, 16, 6);
  } else if (form === 'pithovirus') {
    // Warm honey-amber amphora with 28 crisp longitudinal braided ribs + honeycomb cork
    m.addSphere([0, -0.04, 0], [0.46, 0.74, 0.46], c1, matCryo, 28, 18);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const th = 0.36 + (k / 14) * (Math.PI - 0.55);
        const r = Math.sin(th) * 0.47;
        const twist = Math.sin(th * 2.0) * 0.16;
        pts.push([Math.cos(a + twist) * r, Math.cos(th) * 0.74 - 0.04, Math.sin(a + twist) * r]);
      }
      m.addTube(pts, 0.032, vLerp(c1, c2, 0.65 + (i % 2) * 0.25), matBead, 6);
    }
    // Recessed dark-dimpled honeycomb cork lid
    m.addTorus([0, 0.60, 0], [0, 1, 0], 0.22, 0.052, c2, matRim, 20, 7);
    m.addPrism(12, 0.20, 0.20, 0.08, eulerAxes(0, 0, 0), [0, 0.64, 0], c3, matBead);
    for (const off of [[0, 0], [0.09, 0], [-0.09, 0], [0.045, 0.08], [-0.045, 0.08], [0.045, -0.08], [-0.045, -0.08]]) {
      m.addSphere([off[0], 0.68, off[1]], 0.028, darkCav, matDark, 6, 4);
    }
  } else if (form === 'hsvCutaway') {
    // Antique-bronze spiked envelope cutaway exposing icy-blue beaded icosahedral capsid!
    m.addCutawayShell([0, 0, 0], 0.64, 0.52, c1, c2, darkCav, matCryo, matRim, matDark, { cutAngle: 1.02 });
    m.addTorus([0, 0, 0.34], [0, 0, 1], 0.47, 0.045, vLerp(c2, [0.95, 0.92, 0.80], 0.5), matRim, 24, 6);
    // Blue beaded icosahedral capsid nestled inside
    m.addBeadedIcosahedron([0, 0, -0.04], 0.34, vScale(c3, 0.55), c3, matMetal, matMetal, { subdiv: 3, beadR: 0.056 });
    for (const d of fibSphereDirs(64)) {
      if (d[2] > 0.50) continue;
      m.addCapsule(vScale(d, 0.62), vScale(d, 0.74), 0.018, 0.028, c2, matBead, 6, 2);
    }
  } else if (form === 'vacciniaBrick') {
    // Warm taupe-tan rounded pillow brick tightly wrapped in criss-cross braided rope tubules
    m.addSphere([0, 0, 0], [0.68, 0.44, 0.42], darkCav, matDark, 24, 16);
    for (let i = 0; i < 18; i++) {
      const pts = [];
      const phase = (i / 18) * Math.PI * 2;
      const tilt = (i % 2 === 0 ? 1 : -1) * 0.48;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      for (let k = 0; k <= 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        const ux = Math.cos(a), uy = Math.sin(a) * Math.cos(phase * 0.5), uz = Math.sin(a) * Math.sin(phase * 0.5);
        // Project onto rounded ellipsoid surface
        const rx = ux * ct - uy * st;
        const ry = ux * st + uy * ct;
        const n = vNorm([rx, ry, uz]);
        pts.push([n[0] * 0.71, n[1] * 0.46, n[2] * 0.44]);
      }
      m.addTube(pts, 0.032, vLerp(c1, c3, 0.30 + (i % 3) * 0.25), matCryo, 8, { capStart: false, capEnd: false });
    }
  } else if (form === 'asfvIcosa') {
    m.addBeadedIcosahedron([0, 0, 0], 0.66, c1, c2, matCryo, matBead, { subdiv: 5, beadR: 0.056 });
  } else if (form === 'hpvRosettes') {
    // Warm sandstone-gold berry cluster of 64 five-lobed rosette pentamers
    m.addSphere([0, 0, 0], 0.56, vScale(c1, 0.50), matDark, 20, 14);
    for (const d of fibSphereDirs(64)) {
      m.addRosette(vScale(d, 0.59), d, 0.148, vLerp(c2, c3, rng() * 0.35), vScale(c1, 0.72), matBead);
    }
  } else if (form === 'hbvCutaway') {
    // Burnt-amber spiked envelope cutaway revealing sharp golden geodesic icosahedron core
    m.addCutawayShell([0, 0, 0], 0.64, 0.53, c1, c2, darkCav, matCryo, matRim, matDark, { cutAngle: 1.00 });
    m.addIcosahedron([0, 0, -0.02], 0.35, vScale(c2, 0.55), matMetal, { flat: true });
    const { verts, faces } = getIcosaData();
    const seenEdge = new Set();
    for (const f of faces) {
      for (let e = 0; e < 3; e++) {
        const a = f[e], b = f[(e + 1) % 3];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (seenEdge.has(key)) continue;
        seenEdge.add(key);
        m.addCapsule(vAdd(vScale(verts[a], 0.36), [0, 0, -0.02]), vAdd(vScale(verts[b], 0.36), [0, 0, -0.02]), 0.022, 0.022, c3, matMetal, 6, 1);
      }
    }
    for (const d of fibSphereDirs(58)) {
      if (d[2] > 0.52) continue;
      m.addCapsule(vScale(d, 0.62), vScale(d, 0.76), 0.020, 0.032, c2, matBead, 6, 2);
    }
  } else if (form === 'tmvRod') {
    // Dense golden-ochre helical corn-cob rod around hollow dark lumen
    m.addPrism(14, 0.09, 0.09, 1.44, eulerAxes(0, 0, 0), [0, 0, 0], darkCav, matDark);
    const turns = 12;
    const perTurn = 16;
    const total = turns * perTurn;
    for (let i = 0; i < total; i++) {
      const t = i / total;
      const a = t * turns * Math.PI * 2;
      const y = (t - 0.5) * 1.40;
      const dir = [Math.cos(a), 0, Math.sin(a)];
      m.addCapsule(
        [dir[0] * 0.11, y, dir[2] * 0.11],
        [dir[0] * 0.24, y, dir[2] * 0.24],
        0.048, 0.050, vLerp(c1, c3, 0.28 + (i % 5) * 0.15), matBead, 7, 2,
      );
    }
  } else if (form === 'rotavirus') {
    // Warm honey-gold triple-layered wheel pierced by fine dark recessed circular pores
    m.addSphere([0, 0, 0], 0.53, vScale(c1, 0.46), matDark, 22, 16);
    for (const d of fibSphereDirs(58)) {
      m.addPoreRing(vScale(d, 0.56), d, 0.114, vLerp(c2, c3, rng() * 0.30), vScale(c1, 0.42), matBead);
    }
  } else if (form === 'sarsCov2') {
    // Iconic pebbled matte charcoal-grey sphere + 44 vivid crimson trimeric Spike mushrooms
    m.addSphere([0, 0, 0], 0.52, c1, matCryo, 28, 20, {
      displace: (d) => 1.0 + 0.032 * Math.sin(d[0] * 22) * Math.cos(d[1] * 20) * Math.sin(d[2] * 18),
    });
    for (const d of fibSphereDirs(64)) {
      m.addSphere(vScale(d, 0.52), 0.030, vLerp(c1, [0.85, 0.87, 0.90], 0.35), matCryo, 6, 4);
    }
    for (const d of fibSphereDirs(44)) {
      m.addCapsule(vScale(d, 0.50), vScale(d, 0.68), 0.022, 0.032, c2, matCryo, 7, 1);
      const [bx, , bz] = basisFromY(d);
      const head = vScale(d, 0.72);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        const off = vAdd(vScale(bx, Math.cos(a) * 0.036), vScale(bz, Math.sin(a) * 0.036));
        m.addSphere(vAdd(head, off), 0.044, vLerp(c2, c3, 0.25), matCryo, 7, 5);
      }
    }
  } else if (form === 'fluH1N1') {
    m.addSphere([0, 0, 0], 0.50, c1, matCryo, 24, 18);
    fibSphereDirs(68).forEach((d, idx) => {
      if (idx % 4 === 0) {
        m.addCapsule(vScale(d, 0.48), vScale(d, 0.68), 0.020, 0.018, c3, matCryo, 6, 1);
        m.addSphere(vScale(d, 0.70), 0.064, c3, matCryo, 8, 6);
      } else {
        m.addCapsule(vScale(d, 0.48), vScale(d, 0.70), 0.030, 0.038, vLerp(c1, c2, 0.75), matBead, 7, 2);
      }
    });
  } else if (form === 'ebolaFigure8') {
    const pts = [];
    for (let i = 0; i <= 76; i++) {
      const t = (i / 76) * Math.PI * 2;
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const x = (Math.cos(t) / denom) * 0.92;
      const y = (Math.sin(t) * Math.cos(t) / denom) * 0.62;
      const z = Math.sin(t) * 0.22;
      pts.push([x, y, z]);
    }
    m.addTube(pts, 0.115, (t) => vLerp(c1, c2, 0.45 + 0.45 * Math.sin(t * 72)), matCryo, 12, { capStart: false, capEnd: false });
    for (let i = 0; i < pts.length; i++) {
      const a = i * 2.4;
      const off = [Math.cos(a) * 0.125, Math.sin(a * 0.8) * 0.085, Math.sin(a) * 0.125];
      m.addSphere(vAdd(pts[i], off), 0.024, c3, matBead, 5, 4);
    }
  } else if (form === 'rabiesCutaway') {
    m.addCapsule([0, -0.34, -0.02], [0, 0.30, -0.02], 0.35, 0.35, c1, matCryo, 24, 8);
    m.addCube([0.28, 0.54, 0.14], eulerAxes(0, 0, 0), [0, -0.03, 0.27], vScale(c1, 0.36), matDark);
    const springPts = [];
    for (let i = 0; i <= 88; i++) {
      const t = i / 88;
      const a = t * 13.0 * Math.PI * 2;
      springPts.push([Math.sin(a) * 0.112, -0.27 + t * 0.49, 0.31 + Math.cos(a) * 0.028]);
    }
    m.addTube(springPts, 0.014, vLerp(c2, c3, 0.55), matBead, 6);
    for (const d of fibSphereDirs(96)) {
      const px = d[0] * 0.36, py = d[1] * 0.58 - 0.02, pz = d[2] * 0.36;
      if (pz > 0.18 && Math.abs(px) < 0.17 && py > -0.32 && py < 0.26) continue;
      const base = [px, py, pz];
      m.addCapsule(base, vAdd(base, vScale(vNorm([px, py * 0.25, pz]), 0.09)), 0.016, 0.024, c2, matBead, 6, 1);
    }
  } else if (form === 'hivCutaway') {
    m.addCutawayShell([0, 0, 0], 0.64, 0.52, c1, c2, darkCav, matCryo, matRim, matDark, { cutAngle: 1.02 });
    const conePts = [];
    for (let row = 0; row <= 8; row++) {
      const t = row / 8;
      const y = -0.28 + t * 0.54;
      const rad = 0.09 + t * 0.16;
      const cnt = Math.max(5, Math.round(rad * 42));
      for (let k = 0; k < cnt; k++) {
        const a = (k / cnt) * Math.PI * 2 + row * 0.3;
        conePts.push([Math.cos(a) * rad, y, Math.sin(a) * rad - 0.02]);
      }
    }
    m.addCapsule([0, -0.28, -0.02], [0, 0.24, -0.02], 0.08, 0.23, vScale(c3, 0.55), matDark, 14, 4);
    for (const bp of conePts) {
      m.addSphere(bp, 0.036, vLerp(c3, [0.98, 0.78, 0.38], rng() * 0.45), matBead, 6, 4);
    }
    for (const d of fibSphereDirs(52)) {
      if (d[2] > 0.48) continue;
      m.addCapsule(vScale(d, 0.62), vScale(d, 0.76), 0.022, 0.040, c2, matBead, 6, 2);
    }
  } else if (form === 'dengueHerringbone') {
    m.addSphere([0, 0, 0], 0.62, c1, [0.42, 0.16, 1.0, 6], 42, 28);
  } else if (form === 'poliovirus') {
    m.addIcosahedron([0, 0, 0], 0.58, c1, matCryo, { detail: 2, flat: true });
    for (const d of fibSphereDirs(48)) {
      m.addRosette(vScale(d, 0.59), d, 0.125, c3, c2, matBead);
    }
  } else if (form === 'vsvBullet') {
    m.addCapsule([0, -0.34, 0], [0, 0.32, 0], 0.34, 0.34, c1, matMetal, 24, 8);
    for (let i = 0; i < 11; i++) {
      const y = -0.30 + i * 0.064;
      m.addTorus([0, y, 0], [0, 1, 0], 0.35, 0.018, vLerp(c2, c3, 0.4), matMetal, 22, 6);
    }
    for (const d of fibSphereDirs(76)) {
      if (d[1] < -0.60) continue;
      const base = [d[0] * 0.35, d[1] * 0.56, d[2] * 0.35];
      m.addCapsule(base, vAdd(base, vScale(vNorm([d[0], d[1] * 0.3, d[2]]), 0.085)), 0.014, 0.022, c3, matMetal, 6, 1);
    }
  } else if (form === 'atvSpindle') {
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const s = (t - 0.5) * 2.0;
      pts.push([s * 1.15, Math.sin(s * 1.6) * 0.06, 0]);
    }
    m.addTube(pts, (t) => {
      const u = Math.abs(t - 0.5) * 2.0;
      const bulge = u < 0.42 ? Math.cos((u / 0.42) * Math.PI * 0.5) * 0.34 : 0;
      const tail = Math.pow(Math.max(0, 1 - u), 1.45) * 0.055;
      return Math.max(0.006, bulge + tail);
    }, (t) => vLerp(c1, c3, Math.pow(Math.max(0, 1 - Math.abs(t - 0.5) * 2), 0.7)), matBead, 20);
  } else {
    // norovirus: warm cream-ivory finely sculpted porous sphere
    m.addSphere([0, 0, 0], 0.53, vScale(c1, 0.72), matCryo, 22, 16);
    for (const d of fibSphereDirs(58)) {
      m.addPoreRing(vScale(d, 0.56), d, 0.110, vLerp(c2, c3, 0.40 + rng() * 0.30), vScale(c1, 0.48), matCryo);
    }
  }

  return m.finalize(0.95);
}

// ============================================================
// BACTERIA PLATE-MATCHED DARKFIELD 3D BUILDERS (All 29 species)
// ============================================================
function buildBacteriaMesh(p) {
  const m = new MeshBuilder();
  const rng = mulberry32(p.seed * 41 + 9);
  const { c1, c2, c3, form } = p;
  const matGlass = [0.22, 0.08, 0.62, 1];   // darkfield translucent icy-glass membrane
  const matHalo  = [0.20, 0.04, 0.38, 1];   // outer faint halo capsule
  const matGlow  = [0.26, 0.06, 1.0, 7];    // luminous internal pearl / spore / organelle
  const matFlag  = [0.24, 0.05, 1.0, 7];    // luminous fine hair whip / flagellum
  const matPyrite = [0.22, 0.90, 1.0, 2];   // metallic brass pyrite cube for b28

  const addFlag = (origin, dir, len = 1.05, amp = 0.14, freq = 3.0, r = 0.017, col = c3) => {
    const axes = basisFromY(dir);
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const lx = Math.sin(t * Math.PI * freq) * amp * Math.min(1, t * 2.0);
      const lz = Math.cos(t * Math.PI * freq) * amp * 0.42 * Math.min(1, t * 2.0);
      pts.push(xform([lx, t * len, lz], axes, origin));
    }
    m.addTube(pts, (t) => r * (1 - t * 0.50), col, matFlag, 6);
  };

  if (form === 'giantSulfurFilament') {
    // Graceful S-curve crystal-clear glass tube segmented by septa & packed with 260+ glittering pearls!
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push([(t - 0.5) * 1.95, Math.sin(t * Math.PI * 2.0) * 0.28, Math.cos(t * Math.PI * 1.3) * 0.12]);
    }
    // Outer translucent glass tube
    m.addTube(pts, 0.125, (t) => vLerp(c1, c2, 0.3 + 0.5 * Math.sin(t * 14)), matGlass, 18, { roundCaps: true });
    // Glowing septa dividing rings
    for (let i = 6; i < pts.length - 5; i += 6) {
      const tg = vNorm(vSub(pts[i + 1], pts[i - 1]));
      m.addTorus(pts[i], tg, 0.118, 0.008, c2, matGlow, 14, 5);
    }
    // Packed glittering white & golden sulfur pearls inside!
    for (let i = 2; i < pts.length - 2; i++) {
      const tg = vNorm(vSub(pts[i + 1], pts[i - 1]));
      const [bx, , bz] = basisFromY(tg);
      for (let k = 0; k < 6; k++) {
        const a = rng() * Math.PI * 2;
        const rr = Math.sqrt(rng()) * 0.088;
        const pos = vAdd(pts[i], vAdd(vScale(bx, Math.cos(a) * rr), vScale(bz, Math.sin(a) * rr)));
        m.addSphere(pos, 0.017 + rng() * 0.016, rng() > 0.38 ? c2 : c3, matGlow, 6, 4);
      }
    }
  } else if (form === 'ecoliHalo') {
    m.addCapsule([-0.36, 0, 0], [0.36, 0, 0], 0.22, 0.22, c1, matGlass, 22, 7);
    for (let i = 0; i < 32; i++) {
      m.addSphere([(rng() - 0.5) * 0.72, (rng() - 0.5) * 0.26, (rng() - 0.5) * 0.26], 0.030 + rng() * 0.022, vLerp(c2, c3, rng()), matGlow, 7, 5);
    }
    // Rich halo of 22 fine peritrichous flagella/pili
    for (const d of fibSphereDirs(22)) {
      const sx = d[0] * 0.42, sy = d[1] * 0.20, sz = d[2] * 0.20;
      addFlag([sx, sy, sz], d, 0.42 + rng() * 0.36, 0.075, 2.2, 0.010, c3);
    }
  } else if (form === 'staphCluster') {
    const spots = [
      [0, 0, 0], [0.30, 0.14, 0.06], [-0.30, 0.12, 0.10], [0.06, 0.32, -0.14],
      [-0.14, -0.28, 0.16], [0.24, -0.22, -0.16], [0.16, 0.26, 0.26], [-0.28, -0.12, -0.22],
      [-0.08, 0.08, -0.32], [0.34, -0.06, 0.24], [-0.28, 0.30, -0.08], [0.04, -0.34, -0.04],
      [0.14, -0.10, 0.34], [-0.14, -0.24, -0.24], [0.30, 0.28, -0.06], [-0.36, -0.02, 0.22],
    ];
    for (const s of spots) {
      const r = 0.185 + rng() * 0.02;
      m.addSphere(s, r * 0.62, vLerp(c2, c3, rng() * 0.6), matGlow, 10, 8);
      m.addSphere(s, r, vLerp(c1, c2, rng() * 0.5), matGlass, 14, 10);
    }
  } else if (form === 'bacillusSpore') {
    m.addCapsule([-0.48, 0, 0], [0.48, 0, 0], 0.23, 0.23, c1, matGlass, 22, 7);
    m.addTorus([0, 0, 0], [1, 0, 0], 0.22, 0.012, c2, matGlow, 16, 5);
    m.addSphere([-0.24, 0, 0], [0.20, 0.14, 0.14], c3, matGlow, 14, 10);
    for (let i = 0; i < 18; i++) {
      m.addSphere([(rng() - 0.5) * 0.78, (rng() - 0.5) * 0.24, (rng() - 0.5) * 0.24], 0.028 + rng() * 0.016, c2, matGlow, 6, 4);
    }
  } else if (form === 'pseudoPolar') {
    const pts = [[-0.44, -0.08, 0], [-0.15, 0.04, 0.04], [0.18, 0.06, 0.02], [0.44, -0.02, 0]];
    m.addTube(pts, 0.185, c1, matGlass, 18, { roundCaps: true });
    for (let i = 0; i < 18; i++) {
      m.addSphere([(rng() - 0.5) * 0.7, (rng() - 0.5) * 0.18, (rng() - 0.5) * 0.18], 0.028, c2, matGlow, 6, 4);
    }
    addFlag([0.52, -0.04, 0], [1, -0.18, 0], 1.15, 0.15, 3.2, 0.020, c3);
  } else if (form === 'vibrioComma' || form === 'bdelloPredator') {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = -0.68 + (i / 14) * 1.36;
      pts.push([Math.sin(a) * 0.54, Math.cos(a) * 0.54 - 0.44, 0]);
    }
    m.addTube(pts, form === 'bdelloPredator' ? 0.145 : 0.175, c1, matGlass, 18, { roundCaps: true });
    for (let i = 0; i < 14; i++) {
      const p0 = pts[1 + (i % (pts.length - 2))];
      m.addSphere(vAdd(p0, [(rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12]), 0.032, c2, matGlow, 6, 4);
    }
    addFlag(pts[pts.length - 1], [0.85, -0.45, 0.08], 1.18, 0.16, 3.2, form === 'bdelloPredator' ? 0.026 : 0.018, c3);
  } else if (form === 'helicobacterTuft') {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([(t - 0.5) * 1.05, Math.sin(t * Math.PI * 3.0) * 0.14, Math.cos(t * Math.PI * 3.0) * 0.14]);
    }
    m.addTube(pts, 0.135, c1, matGlass, 16, { roundCaps: true });
    for (let i = 2; i < pts.length - 2; i += 2) {
      m.addSphere(pts[i], 0.048, c2, matGlow, 7, 5);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      addFlag(pts[pts.length - 1], [1, Math.sin(a) * 0.35, Math.cos(a) * 0.35], 0.90, 0.14, 3.0, 0.018, c3);
    }
  } else if (form === 'treponemaCoil' || form === 'borreliaWave') {
    const tight = form === 'treponemaCoil';
    const turns = tight ? 9.0 : 4.2;
    const amp = tight ? 0.115 : 0.21;
    const pts = [];
    for (let i = 0; i <= 76; i++) {
      const t = i / 76;
      const a = t * turns * Math.PI * 2;
      pts.push([(t - 0.5) * 1.78, Math.sin(a) * amp, Math.cos(a) * amp]);
    }
    m.addTube(pts, tight ? 0.036 : 0.046, c2, matGlow, 10, { roundCaps: true });
    m.addTube(pts, tight ? 0.056 : 0.070, c1, matGlass, 10, { roundCaps: true });
  } else if (form === 'tbCord') {
    for (let k = 0; k < 6; k++) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const off = k * 0.95;
        pts.push([(t - 0.5) * 1.56, Math.sin(t * 7.5 + off) * 0.14 + (k - 2.5) * 0.05, Math.cos(t * 6.5 + off) * 0.13]);
      }
      m.addTube(pts, 0.052, vLerp(c1, c2, k / 5), matGlass, 10, { roundCaps: true });
      m.addTube(pts, 0.024, vLerp(c1, c2, 0.55), matGlow, 6, { roundCaps: true });
    }
  } else if (form === 'pneumoDiplococci') {
    // Two glowing sapphire lancet pairs inside clear double halo capsules!
    const pairs = [[-0.36, 0.12, 0.06, 0.35], [0.36, -0.14, -0.06, -0.45]];
    for (const [cx, cy, cz, ang] of pairs) {
      const ax = eulerAxes(0.1, 0.15, ang);
      m.addSphere(xform([-0.14, 0, 0], ax, [cx, cy, cz]), [0.16, 0.13, 0.13], c2, matGlow, 12, 10);
      m.addSphere(xform([0.14, 0, 0], ax, [cx, cy, cz]), [0.16, 0.13, 0.13], c2, matGlow, 12, 10);
      m.addSphere([cx, cy, cz], [0.42, 0.28, 0.28], c3, matHalo, 18, 12, { axes: ax });
    }
  } else if (form === 'botulinumRacket') {
    m.addCapsule([-0.54, 0, 0], [0.34, 0, 0], 0.16, 0.24, c1, matGlass, 20, 6);
    m.addSphere([0.44, 0, 0], [0.28, 0.24, 0.24], c3, matGlow, 18, 12);
    for (let i = 0; i < 16; i++) {
      m.addSphere([-0.42 + rng() * 0.65, (rng() - 0.5) * 0.18, (rng() - 0.5) * 0.18], 0.032, c2, matGlow, 6, 4);
    }
  } else if (form === 'lactoChain') {
    for (let i = 0; i < 4; i++) {
      const cx = (i - 1.5) * 0.44;
      const cy = Math.sin(i * 0.9) * 0.10;
      m.addCapsule([cx - 0.14, cy, 0], [cx + 0.14, cy, 0], 0.13, 0.13, c1, matGlass, 14, 5);
      m.addCapsule([cx - 0.08, cy, 0], [cx + 0.08, cy, 0], 0.068, 0.068, c2, matGlow, 10, 3);
    }
  } else if (form === 'bifidoCluster') {
    const addY = (off, ax) => {
      const coreCol = vLerp(c1, c2, 0.45);
      m.addCapsule(xform([0, -0.34, 0], ax, off), xform([0, 0.04, 0], ax, off), 0.095, 0.105, c1, matGlass, 12, 4);
      m.addCapsule(xform([0, 0.04, 0], ax, off), xform([-0.26, 0.30, 0], ax, off), 0.092, 0.082, c2, matGlass, 12, 4);
      m.addCapsule(xform([0, 0.04, 0], ax, off), xform([0.26, 0.28, 0], ax, off), 0.092, 0.082, c2, matGlass, 12, 4);
      m.addCapsule(xform([0, -0.30, 0], ax, off), xform([0, 0.03, 0], ax, off), 0.046, 0.050, coreCol, matGlow, 8, 3);
      m.addCapsule(xform([0, 0.04, 0], ax, off), xform([-0.22, 0.26, 0], ax, off), 0.044, 0.040, coreCol, matGlow, 8, 3);
      m.addCapsule(xform([0, 0.04, 0], ax, off), xform([0.22, 0.24, 0], ax, off), 0.044, 0.040, coreCol, matGlow, 8, 3);
      m.addSphere(xform([0, -0.10, 0], ax, off), 0.055, c3, matGlow, 6, 5);
    };
    addY([-0.26, 0.16, 0.10], eulerAxes(0.2, 0.3, 0.45));
    addY([0.26, -0.10, -0.06], eulerAxes(-0.2, -0.4, -0.55));
    addY([0.04, -0.26, 0.22], eulerAxes(0.4, 0.8, 1.2));
  } else if (form === 'streptoTree') {
    const branch = (p0, dir, len, r, depth) => {
      const p1 = vAdd(p0, vScale(vNorm(dir), len));
      m.addCapsule(p0, p1, r, r * 0.80, depth > 0 ? c1 : c2, matGlass, 8, 2);
      m.addCapsule(p0, p1, r * 0.46, r * 0.40, c2, matGlow, 6, 1);
      if (depth > 0) {
        branch(p1, vAdd(dir, [0.62, 0.30, 0.28]), len * 0.68, r * 0.80, depth - 1);
        branch(p1, vAdd(dir, [-0.58, 0.34, -0.28]), len * 0.68, r * 0.80, depth - 1);
      } else {
        for (let i = 1; i <= 4; i++) {
          const a = i * 1.35;
          m.addSphere(vAdd(p1, [Math.cos(a) * 0.058, i * 0.056, Math.sin(a) * 0.058]), 0.036, c3, matGlow, 7, 5);
        }
      }
    };
    branch([0, -0.68, 0], [0, 1, 0], 0.42, 0.062, 3);
  } else if (form === 'deinoTetrad') {
    const pos = [[-0.23, -0.23, 0], [0.23, -0.23, 0], [-0.23, 0.23, 0], [0.23, 0.23, 0]];
    for (const q of pos) {
      m.addSphere(q, 0.165, c2, matGlow, 14, 10);
      m.addSphere(q, 0.275, c1, matGlass, 18, 12);
    }
    m.addSphere([0, 0, 0], [0.58, 0.58, 0.36], c3, matHalo, 20, 12);
  } else if (form === 'fischeriTrio') {
    const items = [
      [[-0.36, 0.20, 0.10], [0.06, 0.36, 0.02]],
      [[-0.08, -0.32, -0.06], [0.38, -0.14, -0.12]],
      [[0.22, 0.12, 0.22], [0.26, -0.22, 0.18]],
    ];
    for (const [a, b] of items) {
      m.addCapsule(a, b, 0.12, 0.115, c1, matGlass, 14, 5);
      m.addCapsule(vLerp(a, b, 0.25), vLerp(a, b, 0.75), 0.056, 0.056, c2, matGlow, 8, 3);
      addFlag(a, vSub(a, b), 0.65, 0.10, 2.6, 0.014, c3);
    }
  } else if (form === 'thermusCross') {
    // Iconic X-crossed pair of long glowing golden-amber rods
    const ax1 = eulerAxes(0.12, 0.15, 0.68);
    const ax2 = eulerAxes(-0.14, -0.12, -0.68);
    const beadCol = vLerp(c2, c3, 0.35);
    for (const ax of [ax1, ax2]) {
      m.addCapsule(xform([-0.62, 0, 0], ax), xform([0.62, 0, 0], ax), 0.125, 0.125, c1, matGlass, 16, 5);
      for (let i = -3; i <= 3; i++) {
        m.addSphere(xform([i * 0.16, 0, 0], ax), 0.062, beadCol, matGlow, 7, 5);
      }
    }
  } else if (form === 'magnetoSpiral') {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      pts.push([(t - 0.5) * 1.48, Math.sin(t * Math.PI * 3) * 0.18, Math.cos(t * Math.PI * 3) * 0.18]);
    }
    m.addTube(pts, 0.135, c1, matGlass, 16, { roundCaps: true });
    // Crisp linear chain of 10 metallic octahedral magnetite crystals!
    for (let i = 4; i < pts.length - 4; i += 2) {
      m.addOctahedron(0.064, 0.064, 0.064, eulerAxes(i * 0.4, i * 0.6, 0), pts[i], [0.42, 0.48, 0.56], [0.16, 0.92, 1.0, 2]);
    }
    addFlag(pts[0], [-1, 0.10, -0.06], 0.72, 0.11, 2.8, 0.022, c3);
    addFlag(pts[pts.length - 1], [1, -0.10, 0.06], 0.72, 0.11, 2.8, 0.022, c3);
  } else if (form === 'cauloStalk') {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = -0.8 + (i / 14) * 1.6;
      pts.push([Math.sin(a) * 0.50, Math.cos(a) * 0.50 - 0.30, 0]);
    }
    m.addTube(pts, 0.15, c1, matGlass, 16, { roundCaps: true });
    for (let i = 2; i < pts.length - 2; i += 2) {
      m.addSphere(pts[i], 0.056, c2, matGlow, 7, 5);
    }
    const end = pts[pts.length - 1];
    m.addCapsule(end, vAdd(end, [0.56, -0.34, 0]), 0.028, 0.022, c3, matGlow, 8, 2);
    m.addSphere(vAdd(end, [0.58, -0.36, 0]), [0.085, 0.048, 0.085], c3, matGlow, 10, 6);
  } else if (form === 'spirulinaCoil') {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const a = t * 5.8 * Math.PI * 2;
      pts.push([(t - 0.5) * 1.62, Math.sin(a) * 0.25, Math.cos(a) * 0.25]);
    }
    m.addTube(pts, 0.040, vLerp(c1, c2, 0.5), matGlow, 10, { roundCaps: true });
    m.addTube(pts, 0.074, c1, matGlass, 12, { roundCaps: true });
    for (let i = 2; i < pts.length - 2; i += 4) {
      const tg = vNorm(vSub(pts[i + 1], pts[i - 1]));
      m.addTorus(pts[i], tg, 0.070, 0.010, c3, matGlow, 10, 4);
    }
  } else if (form === 'nostocNecklace') {
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const a = t * Math.PI * 1.9;
      const pos = [Math.cos(a) * 0.64, Math.sin(a * 2.0) * 0.18, Math.sin(a) * 0.64];
      const isHet = i === 4 || i === 11;
      const r = isHet ? 0.14 : 0.105;
      m.addSphere(pos, r * 0.62, isHet ? c3 : c2, matGlow, 9, 7);
      m.addSphere(pos, r, isHet ? c3 : c1, matGlass, 12, 9);
    }
  } else if (form === 'prochloroTrio') {
    // Trio of luminous emerald glass spheres revealing concentric chlorophyll rings inside!
    const spots = [[-0.36, 0.18, 0.04], [0.36, 0.16, -0.06], [0.02, -0.34, 0.10]];
    for (const s of spots) {
      m.addSphere(s, 0.15, c2, matGlow, 12, 9);
      m.addTorus(s, [0.3, 0.9, 0.2], 0.23, 0.022, c3, matGlow, 18, 5);
      m.addSphere(s, 0.30, c1, matGlass, 18, 12);
    }
  } else if (form === 'myxoSwarm') {
    // Branching golden fruiting body rising above a dense colony swarm of 48 golden rods!
    m.addCapsule([0, -0.32, 0], [0, 0.28, 0], 0.16, 0.12, c1, matGlow, 12, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tip = [Math.cos(a) * 0.28, 0.44 + (i % 2) * 0.12, Math.sin(a) * 0.28];
      m.addCapsule([0, 0.18, 0], tip, 0.075, 0.055, c2, matGlow, 8, 2);
      m.addSphere(tip, 0.105, c3, matGlow, 10, 7);
    }
    for (let i = 0; i < 44; i++) {
      const a = rng() * Math.PI * 2;
      const rr = 0.08 + Math.sqrt(rng()) * 0.64;
      const p0 = [Math.cos(a) * rr, -0.38 + (rng() - 0.5) * 0.12, Math.sin(a) * rr];
      const ang2 = a + (rng() - 0.5) * 0.8;
      const p1 = vAdd(p0, [Math.cos(ang2) * 0.18, 0.03, Math.sin(ang2) * 0.18]);
      m.addCapsule(p0, p1, 0.034, 0.032, vLerp(c1, c3, rng()), matGlow, 6, 2);
    }
  } else if (form === 'mycoFlask') {
    m.addSphere([-0.22, 0, 0], [0.42, 0.34, 0.34], c1, matGlass, 22, 16);
    m.addCapsule([0.08, 0, 0], [0.56, 0, 0], 0.20, 0.11, c1, matGlass, 16, 4);
    m.addSphere([0.62, 0, 0], 0.11, c3, matGlow, 10, 7);
    for (let i = 0; i < 16; i++) {
      m.addSphere([-0.22 + (rng() - 0.5) * 0.44, (rng() - 0.5) * 0.34, (rng() - 0.5) * 0.34], 0.045 + rng() * 0.032, vLerp(c2, c3, rng()), matGlow, 7, 5);
    }
  } else if (form === 'rhodoTrio') {
    const poses = [
      [[-0.36, 0.24, 0.08], [0.16, 0.38, 0.02]],
      [[-0.24, -0.26, -0.06], [0.34, -0.14, -0.10]],
      [[0.14, -0.02, 0.24], [0.52, 0.16, 0.14]],
    ];
    const vesCol = vLerp(c1, c2, 0.70);
    for (const [a, b] of poses) {
      m.addCapsule(a, b, 0.135, 0.135, c1, matGlass, 16, 5);
      m.addCapsule(vLerp(a, b, 0.12), vLerp(a, b, 0.88), 0.076, 0.076, c1, matGlow, 10, 4);
      for (let k = 0; k < 5; k++) {
        m.addSphere(vAdd(vLerp(a, b, 0.2 + k * 0.15), [(rng() - 0.5) * 0.07, (rng() - 0.5) * 0.07, (rng() - 0.5) * 0.07]), 0.048, vesCol, matGlow, 7, 5);
      }
    }
  } else if (form === 'rhizoTrio') {
    const addClub = (off, ax) => {
      const coreCol = vLerp(c1, c2, 0.45);
      m.addCapsule(xform([0, -0.24, 0], ax, off), xform([0, 0.06, 0], ax, off), 0.10, 0.12, c1, matGlass, 12, 4);
      m.addCapsule(xform([0, 0.06, 0], ax, off), xform([-0.18, 0.24, 0], ax, off), 0.095, 0.085, c2, matGlass, 10, 4);
      m.addCapsule(xform([0, 0.06, 0], ax, off), xform([0.18, 0.22, 0], ax, off), 0.095, 0.085, c2, matGlass, 10, 4);
      m.addCapsule(xform([0, -0.20, 0], ax, off), xform([0, 0.05, 0], ax, off), 0.048, 0.054, coreCol, matGlow, 8, 3);
      m.addCapsule(xform([0, 0.06, 0], ax, off), xform([-0.15, 0.21, 0], ax, off), 0.045, 0.040, coreCol, matGlow, 8, 3);
      m.addCapsule(xform([0, 0.06, 0], ax, off), xform([0.15, 0.19, 0], ax, off), 0.045, 0.040, coreCol, matGlow, 8, 3);
      m.addSphere(off, 0.058, c3, matGlow, 6, 5);
    };
    addClub([-0.32, 0.18, 0.08], eulerAxes(0.2, 0.3, 0.5));
    addClub([0.32, 0.12, -0.06], eulerAxes(-0.2, -0.2, -0.45));
    addClub([0.0, -0.32, 0.06], eulerAxes(0.3, 0.7, 0.9));
  } else if (form === 'acidiPyrite') {
    // Faceted golden-brass metallic pyrite cube colonized by 18 clinging amber-copper rods!
    const ax = eulerAxes(0.36, 0.52, 0.18);
    m.addCube([0.74, 0.72, 0.74], ax, [0, 0, 0], c3, matPyrite);
    const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const fn of faces) {
      const wn = xformN(fn, ax);
      const [bx, , bz] = basisFromY(wn);
      for (let k = 0; k < 3; k++) {
        const u = (rng() - 0.5) * 0.44, v = (rng() - 0.5) * 0.44;
        const center = vAdd(vScale(wn, 0.40), vAdd(vScale(bx, u), vScale(bz, v)));
        const a = rng() * Math.PI * 2;
        const dir = vAdd(vScale(bx, Math.cos(a)), vScale(bz, Math.sin(a)));
        const rodCol = vLerp(c1, c2, rng());
        m.addCapsule(vAdd(center, vScale(dir, -0.14)), vAdd(center, vScale(dir, 0.14)), 0.044, 0.040, rodCol, matGlow, 8, 3);
        m.addCapsule(vAdd(center, vScale(dir, -0.14)), vAdd(center, vScale(dir, 0.14)), 0.062, 0.056, rodCol, matGlass, 10, 3);
        m.addSphere(center, 0.036, c2, matGlow, 6, 4);
      }
    }
  } else {
    m.addCapsule([-0.4, 0, 0], [0.4, 0, 0], 0.22, 0.22, c1, matGlass, 18, 6);
  }

  return m.finalize(0.94);
}

// ============================================================
// MINERAL PLATE-MATCHED 3D BUILDERS (All 25 species) + GROWTH
// ============================================================
function mineralMatForHabit(habit, p) {
  if (habit === 'goldLeaf') return [0.16, 0.94, 1.0, 2];
  if (habit === 'cube' && (p.form === 'pyriteCubes' || p.form === 'galenaCubes')) return [0.14, 0.90, 1.0, 2];
  if (habit === 'sword') return [0.12, 0.88, 1.0, 2];
  if (habit === 'dome') return [0.32, 0.14, 1.0, 4];
  if (habit === 'iridSlab') return [0.18, 0.25, 1.0, 8];
  if (habit === 'opalGem') return [0.14, 0.18, 1.0, 9];
  if (habit === 'diamond') return [0.08, 0.10, 1.0, 10];
  return [0.13, 0.10, 1.0, 3]; // vitreous gem crystal
}

function addHabitCrystal(m, habit, pos, axes, len, rad, p, rng, matOverride = null) {
  const mat = matOverride || mineralMatForHabit(habit, p);
  const cMid = vLerp(p.c1, p.c2, 0.35 + rng() * 0.45);
  const cTip = vLerp(p.c2, p.c3, 0.45 + rng() * 0.40);
  const center = vAdd(pos, xform([0, len * 0.44, 0], axes));
  if (habit === 'hexPrism') {
    m.addPrism(6, rad, rad * 0.96, len, axes, center, cMid, mat, { tipTop: len * 0.08, colorBot: p.c1, colorTop: cTip });
  } else if (habit === 'point') {
    m.addPrism(6, rad, rad * 0.88, len * 0.72, axes, vAdd(pos, xform([0, len * 0.32, 0], axes)), cMid, mat, { tipTop: len * 0.42, colorBot: p.c1, colorTop: cTip });
  } else if (habit === 'barrel') {
    m.addPrism(6, rad * 0.96, rad * 0.96, len * 0.62, axes, center, cMid, mat, { tipTop: len * 0.12, tipBot: len * 0.08, colorBot: p.c1, colorTop: cTip });
  } else if (habit === 'cube') {
    m.addCube([rad * 1.9, rad * 1.9, rad * 1.9], axes, vAdd(pos, xform([0, rad * 0.72, 0], axes)), cMid, mat);
  } else if (habit === 'rhomb') {
    m.addRhombohedron([rad * 1.9, len * 0.85, rad * 1.75], axes, center, cMid, mat, 0.38);
  } else if (habit === 'octa' || habit === 'diamond') {
    m.addOctahedron(rad * 1.15, len * 0.76, rad * 1.15, axes, center, cTip, mat);
  } else if (habit === 'plate') {
    m.addCube([rad * 2.15, len * 0.88, rad * 0.34], axes, center, cMid, mat);
  } else if (habit === 'blade') {
    m.addPrism(4, rad * 1.25, rad * 0.42, len, axes, center, cMid, mat, { tipTop: len * 0.24, colorBot: p.c1, colorTop: cTip });
  } else if (habit === 'sword') {
    m.addPrism(4, rad * 0.92, rad * 0.26, len, axes, center, cMid, mat, { tipTop: len * 0.34, colorBot: p.c1, colorTop: cTip });
  } else if (habit === 'goldLeaf') {
    m.addPrism(4, rad * 0.72, rad * 0.56, len, axes, center, cMid, mat, { tipTop: len * 0.14 });
    m.addCube([rad * 2.0, len * 0.42, rad * 0.22], eulerAxes(0.2, 0.4, 0.5), vAdd(pos, xform([0, len * 0.65, 0], axes)), cTip, mat);
  } else if (habit === 'dome') {
    m.addSphere(vAdd(pos, xform([0, rad * 0.32, 0], axes)), [rad * 1.05, rad * 0.90, rad * 1.05], cMid, mat, 12, 8);
  } else if (habit === 'tourmalinePrism') {
    m.addPrism(6, rad, rad * 0.96, len * 0.46, axes, vAdd(pos, xform([0, len * 0.20, 0], axes)), p.c1, mat);
    m.addPrism(6, rad * 0.96, rad * 0.95, len * 0.16, axes, vAdd(pos, xform([0, len * 0.50, 0], axes)), p.c3, mat);
    m.addPrism(6, rad * 0.95, rad * 0.92, len * 0.42, axes, vAdd(pos, xform([0, len * 0.78, 0], axes)), p.c2, mat, { tipTop: len * 0.08 });
  } else if (habit === 'iridSlab') {
    m.addCube([rad * 1.7, len * 0.72, rad * 0.62], axes, center, p.c2, mat);
  } else if (habit === 'opalGem') {
    m.addSphere(vAdd(pos, xform([0, rad * 0.45, 0], axes)), [rad * 1.15, rad * 0.85, rad * 0.92], p.c1, mat, 8, 6, { flat: true });
  } else {
    m.addPrism(6, rad, rad * 0.9, len, axes, center, cMid, mat, { tipTop: len * 0.22 });
  }
}

function buildSingleMineralCrystal(p, habit, idx = 0) {
  const m = new MeshBuilder();
  const rng = mulberry32((p.seed || 101) * 31 + idx * 97 + 17);
  const axes = eulerAxes((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
  const hScale = 0.84 + rng() * 0.42;
  const rScale = 0.85 + rng() * 0.35;
  addHabitCrystal(m, habit || p.growthHabit || 'point', [0, 0, 0], axes, 0.42 * hScale, 0.115 * rScale, p, rng);
  return {
    opaque: new Float32Array(m.opaque),
    translucent: new Float32Array(m.translucent),
  };
}

function buildMineralMesh(p) {
  const m = new MeshBuilder();
  const rng = mulberry32(p.seed * 29 + 11);
  const { c1, c2, c3, form, matrixCol } = p;
  const matRock  = [0.82, 0.04, 1.0, 0];
  const matGem   = [0.13, 0.10, 1.0, 3];
  const matMetal = [0.13, 0.90, 1.0, 2];
  const matGold  = [0.14, 0.95, 1.0, 2];
  const matMal   = [0.34, 0.14, 1.0, 4];
  const matLab   = [0.18, 0.24, 1.0, 8];
  const matOpal  = [0.12, 0.18, 1.0, 9];
  const matDia   = [0.08, 0.12, 1.0, 10];
  const mCol = matrixCol || [0.24, 0.24, 0.26];

  const makeRingSlots = (count = 12, rx = 0.54, ry = -0.10, rz = 0.46, yBias = 0.42) => {
    const slots = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.32;
      const tier = i % 3;
      const rMul = tier === 0 ? 0.58 : (tier === 1 ? 0.88 : 1.06);
      const pos = [Math.cos(a) * rx * rMul, ry + (tier === 0 ? 0.22 : (tier === 1 ? 0.06 : -0.06)), Math.sin(a) * rz * rMul];
      const dir = vNorm([Math.cos(a) * 0.65, yBias + (2 - tier) * 0.36, Math.sin(a) * 0.65]);
      slots.push({ pos, dir, baseScale: tier === 0 ? 0.94 : (tier === 1 ? 0.80 : 0.66) });
    }
    return slots;
  };

  let rawSlots = makeRingSlots(12);

  if (form === 'emeraldCluster') {
    m.addRockBase([0, -0.34, 0], [0.76, 0.34, 0.62], p.seed, mCol, matRock, 16, 10);
    // Scattered brassy pyrite flecks on dark Muzo shale
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2;
      m.addCube([0.07, 0.07, 0.07], eulerAxes(rng(), rng(), rng()), [Math.cos(a) * (0.28 + rng() * 0.34), -0.14 + rng() * 0.06, Math.sin(a) * (0.26 + rng() * 0.24)], [0.86, 0.76, 0.42], matMetal);
    }
    const specs = [
      [[0.0, -0.18, 0.0],   [0.06, 0.2, 0.22],   0.88, 0.19],
      [[-0.26, -0.20, 0.16],[0.18, -0.3, 0.42],  0.60, 0.13],
      [[0.28, -0.22, 0.12], [-0.14, 0.4, -0.38], 0.56, 0.12],
      [[0.12, -0.22, -0.22],[-0.34, 0.1, -0.15], 0.50, 0.11],
      [[-0.18, -0.24, -0.18],[-0.28, 0.6, 0.36], 0.40, 0.095],
      [[0.36, -0.26, -0.06],[0.08, 0.2, -0.62],  0.38, 0.09],
      [[-0.08, -0.22, 0.28],[0.42, 0.3, 0.14],   0.36, 0.085],
    ];
    for (const [pos, rot, h, r] of specs) {
      addHabitCrystal(m, 'hexPrism', pos, eulerAxes(...rot), h, r, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.58, -0.14, 0.48, 0.55);
  } else if (form === 'azuriteBlades') {
    m.addRockBase([0, -0.34, 0], [0.68, 0.28, 0.54], p.seed, mCol, matRock);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rng() * 0.2;
      const rr = 0.06 + rng() * 0.38;
      const pos = [Math.cos(a) * rr, -0.22 + rng() * 0.06, Math.sin(a) * rr];
      const axes = eulerAxes(Math.sin(a) * (0.28 + rng() * 0.42), a, -Math.cos(a) * (0.28 + rng() * 0.42));
      addHabitCrystal(m, 'blade', pos, axes, 0.48 + rng() * 0.34, 0.09 + rng() * 0.05, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.52, -0.18, 0.44, 0.65);
  } else if (form === 'lazuriteMassive') {
    m.addRockBase([0, -0.28, 0], [0.72, 0.34, 0.58], p.seed, mCol, matRock);
    m.addRockBase([0, 0.06, 0], [0.58, 0.52, 0.50], p.seed + 7, c1, matGem, 14, 10);
    for (let i = 0; i < 18; i++) {
      const d = fibSphereDirs(18)[i];
      if (d[1] < -0.25) continue;
      m.addCube([0.075, 0.075, 0.075], eulerAxes(rng() * 2, rng() * 2, rng()), [d[0] * 0.52, 0.06 + d[1] * 0.46, d[2] * 0.44], c3, matGold);
    }
    rawSlots = makeRingSlots(12, 0.56, -0.06, 0.48, 0.62);
  } else if (form === 'aquaTower') {
    m.addRockBase([0, -0.44, 0], [0.64, 0.30, 0.54], p.seed, mCol, matRock);
    addHabitCrystal(m, 'hexPrism', [0, -0.32, 0], eulerAxes(0.06, 0.25, -0.05), 1.06, 0.26, p, rng, matGem);
    addHabitCrystal(m, 'hexPrism', [-0.26, -0.34, 0.14], eulerAxes(0.18, 0.6, 0.26), 0.46, 0.11, p, rng, matGem);
    addHabitCrystal(m, 'hexPrism', [0.24, -0.36, -0.10], eulerAxes(-0.14, 0.1, -0.24), 0.38, 0.095, p, rng, matGem);
    rawSlots = makeRingSlots(12, 0.50, -0.24, 0.44, 0.68);
  } else if (form === 'celestineGeode') {
    m.addCutawayShell([0, 0, -0.06], 0.66, 0.48, mCol, vLerp(mCol, c1, 0.35), vScale(c1, 0.55), matRock, matRock, matRock, { cutAngle: 1.08, segA: 12, segP: 20 });
    for (const d of fibSphereDirs(34)) {
      if (d[2] < 0.05) continue;
      const pos = [d[0] * 0.42, d[1] * 0.42, -0.08 + d[2] * 0.32];
      const axes = basisFromY(vNorm([-d[0] * 0.7, -d[1] * 0.7, 0.9]));
      addHabitCrystal(m, 'point', pos, axes, 0.22 + rng() * 0.14, 0.065 + rng() * 0.03, p, rng, matGem);
    }
    rawSlots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { pos: [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.04], dir: vNorm([Math.cos(a) * 0.3, Math.sin(a) * 0.3, 1]), baseScale: 0.62 };
    });
  } else if (form === 'fluoriteCubes') {
    m.addRockBase([0, -0.38, 0], [0.64, 0.24, 0.54], p.seed, mCol, matRock);
    const cubes = [
      [[0, 0.02, 0], 0.52, [0.12, 0.38, 0.08]],
      [[-0.30, -0.10, 0.14], 0.38, [0.22, -0.30, 0.16]],
      [[0.28, -0.06, -0.12], 0.40, [-0.14, 0.52, -0.22]],
      [[0.12, 0.24, 0.22], 0.30, [0.34, 0.18, 0.24]],
      [[-0.18, 0.22, -0.22], 0.32, [-0.28, 0.44, -0.12]],
      [[0.36, -0.18, 0.18], 0.26, [0.06, 0.72, -0.14]],
      [[-0.32, -0.18, -0.20], 0.28, [0.18, 0.12, 0.28]],
    ];
    for (const [pos, sz, rot] of cubes) {
      m.addCube([sz, sz, sz], eulerAxes(...rot), pos, vLerp(c1, c2, rng() * 0.7), matGem);
    }
    rawSlots = makeRingSlots(12, 0.50, -0.12, 0.46, 0.55);
  } else if (form === 'malachiteBotryoidal') {
    m.addRockBase([0, -0.28, 0], [0.72, 0.28, 0.58], p.seed, mCol, matRock);
    const domes = [
      [[0, 0.04, 0], 0.38], [[-0.34, -0.06, 0.12], 0.28], [[0.34, -0.04, 0.08], 0.29],
      [[0.10, -0.04, -0.30], 0.26], [[-0.18, 0.12, -0.22], 0.24], [[0.20, 0.14, 0.26], 0.22],
      [[-0.38, -0.12, -0.18], 0.22], [[0.42, -0.14, -0.14], 0.20], [[0.0, 0.22, 0.02], 0.24],
    ];
    for (const [pos, r] of domes) {
      m.addSphere(pos, r, c2, matMal, 18, 12);
    }
    rawSlots = makeRingSlots(12, 0.52, -0.06, 0.46, 0.62);
  } else if (form === 'dioptaseCluster') {
    m.addRockBase([0, -0.32, 0], [0.70, 0.30, 0.56], p.seed, mCol, matRock);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3;
      const rr = 0.08 + Math.sqrt(rng()) * 0.42;
      const pos = [Math.cos(a) * rr, -0.16 + rng() * 0.10, Math.sin(a) * rr];
      addHabitCrystal(m, 'rhomb', pos, eulerAxes((rng() - 0.5) * 0.9, a, (rng() - 0.5) * 0.9), 0.30 + rng() * 0.18, 0.11 + rng() * 0.04, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.54, -0.12, 0.46, 0.58);
  } else if (form === 'peridotCluster') {
    m.addRockBase([0, -0.34, 0], [0.64, 0.24, 0.52], p.seed, mCol, matRock);
    const pts = [
      [[0, -0.24, 0], [0.05, 0.1, 0.06], 0.86, 0.20],
      [[-0.24, -0.24, 0.10], [0.16, 0.4, 0.26], 0.66, 0.15],
      [[0.26, -0.24, 0.06], [-0.14, 0.2, -0.28], 0.62, 0.14],
      [[0.08, -0.26, -0.22], [-0.28, 0.3, -0.12], 0.52, 0.12],
      [[-0.14, -0.26, -0.18], [-0.22, 0.7, 0.24], 0.46, 0.11],
      [[0.04, -0.24, 0.24], [0.28, 0.2, 0.08], 0.48, 0.11],
    ];
    for (const [pos, rot, h, r] of pts) {
      addHabitCrystal(m, 'point', pos, eulerAxes(...rot), h, r, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.50, -0.18, 0.42, 0.62);
  } else if (form === 'sulfurDipyramids') {
    m.addRockBase([0, -0.34, 0], [0.68, 0.24, 0.54], p.seed, mCol, matRock);
    const octa = [
      [[0, 0.06, 0], 0.28, 0.46, [0.1, 0.2, 0.14]],
      [[-0.28, -0.02, 0.12], 0.22, 0.34, [0.22, -0.3, 0.28]],
      [[0.30, -0.02, 0.08], 0.21, 0.36, [-0.16, 0.4, -0.24]],
      [[0.08, -0.04, -0.26], 0.19, 0.30, [-0.30, 0.1, -0.16]],
      [[-0.18, -0.06, -0.22], 0.18, 0.28, [-0.24, 0.6, 0.20]],
      [[0.18, 0.10, 0.24], 0.16, 0.26, [0.34, 0.2, -0.18]],
      [[-0.36, -0.14, -0.08], 0.16, 0.24, [0.06, 0.1, 0.48]],
    ];
    for (const [pos, r, h, rot] of octa) {
      m.addOctahedron(r, h, r * 0.85, eulerAxes(...rot), pos, vLerp(c1, c3, rng() * 0.6), matGem);
    }
    rawSlots = makeRingSlots(12, 0.54, -0.14, 0.46, 0.62);
  } else if (form === 'goldDendrite') {
    m.addRockBase([0, -0.36, 0], [0.64, 0.30, 0.50], p.seed, mCol, matRock);
    const branch = (p0, dir, len, r, depth) => {
      const p1 = vAdd(p0, vScale(vNorm(dir), len));
      m.addCapsule(p0, p1, r, r * 0.72, vLerp(c1, c3, 0.4 + rng() * 0.5), matGold, 6, 1);
      m.addOctahedron(r * 1.4, r * 1.6, r * 0.9, basisFromY(dir), p1, c2, matGold);
      if (depth > 0) {
        branch(p1, vAdd(dir, [0.55, 0.36, 0.25]), len * 0.72, r * 0.78, depth - 1);
        branch(p1, vAdd(dir, [-0.52, 0.34, -0.22]), len * 0.72, r * 0.78, depth - 1);
      }
    };
    branch([0, -0.22, 0], [0.1, 1, 0], 0.38, 0.062, 2);
    branch([-0.22, -0.24, 0.12], [-0.4, 0.9, 0.2], 0.28, 0.048, 2);
    branch([0.24, -0.24, -0.06], [0.45, 0.88, -0.16], 0.26, 0.046, 1);
    rawSlots = makeRingSlots(12, 0.48, -0.20, 0.40, 0.68);
  } else if (form === 'pyriteCubes') {
    m.addRockBase([0, -0.34, 0], [0.62, 0.26, 0.52], p.seed, mCol, matRock);
    const cubes = [
      [[0.02, 0.06, 0.0], 0.58, [0.14, 0.32, 0.08]],
      [[-0.32, -0.08, 0.18], 0.40, [-0.12, 0.68, 0.22]],
      [[0.34, -0.10, -0.14], 0.42, [0.28, -0.24, -0.16]],
      [[-0.14, -0.12, -0.30], 0.34, [0.06, 0.20, 0.32]],
      [[0.22, 0.24, 0.22], 0.28, [-0.22, 0.52, 0.14]],
    ];
    for (const [pos, sz, rot] of cubes) {
      m.addCube([sz, sz, sz], eulerAxes(...rot), pos, vLerp(c1, c3, 0.35 + rng() * 0.4), matMetal);
    }
    rawSlots = makeRingSlots(12, 0.50, -0.10, 0.44, 0.56);
  } else if (form === 'citrineCluster') {
    m.addRockBase([0, -0.36, 0], [0.68, 0.26, 0.56], p.seed, mCol, matRock);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rr = i === 0 ? 0 : (0.14 + (i % 3) * 0.14);
      const pos = [Math.cos(a) * rr, -0.24, Math.sin(a) * rr];
      const tilt = rr * 1.15;
      const axes = eulerAxes(Math.sin(a) * tilt, a, -Math.cos(a) * tilt);
      addHabitCrystal(m, 'point', pos, axes, i === 0 ? 0.86 : (0.36 + rng() * 0.34), i === 0 ? 0.16 : (0.08 + rng() * 0.05), p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.54, -0.18, 0.46, 0.60);
  } else if (form === 'wulfenitePlates') {
    m.addRockBase([0, -0.34, 0], [0.68, 0.26, 0.54], p.seed, mCol, matRock);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rng() * 0.25;
      const rr = 0.06 + rng() * 0.36;
      const pos = [Math.cos(a) * rr, -0.16 + rng() * 0.14, Math.sin(a) * rr];
      const axes = eulerAxes((rng() - 0.5) * 0.8, a + rng() * 0.6, (rng() - 0.5) * 0.8);
      addHabitCrystal(m, 'plate', pos, axes, 0.36 + rng() * 0.18, 0.18 + rng() * 0.06, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.52, -0.14, 0.44, 0.62);
  } else if (form === 'vanadiniteBarrels') {
    m.addRockBase([0, -0.30, 0], [0.70, 0.26, 0.56], p.seed, mCol, matRock);
    for (let i = 0; i < 20; i++) {
      const d = fibSphereDirs(24)[i];
      if (d[1] < -0.1) continue;
      const pos = [d[0] * 0.52, -0.14 + d[1] * 0.24, d[2] * 0.42];
      addHabitCrystal(m, 'barrel', pos, basisFromY(vNorm([d[0], d[1] + 0.5, d[2]])), 0.20 + rng() * 0.12, 0.10 + rng() * 0.04, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.54, -0.12, 0.46, 0.58);
  } else if (form === 'rhodoRhomb') {
    m.addRockBase([0, -0.36, 0], [0.68, 0.30, 0.56], p.seed, mCol, matRock);
    addHabitCrystal(m, 'rhomb', [0, -0.16, 0.02], eulerAxes(0.18, 0.36, 0.12), 0.68, 0.28, p, rng, matGem);
    addHabitCrystal(m, 'rhomb', [-0.30, -0.20, 0.14], eulerAxes(0.24, -0.45, 0.30), 0.36, 0.15, p, rng, matGem);
    addHabitCrystal(m, 'rhomb', [0.30, -0.22, -0.06], eulerAxes(-0.20, 0.55, -0.26), 0.34, 0.14, p, rng, matGem);
    rawSlots = makeRingSlots(12, 0.52, -0.18, 0.44, 0.58);
  } else if (form === 'cinnabarTwins') {
    m.addRockBase([0, -0.34, 0], [0.70, 0.28, 0.56], p.seed, mCol, matRock);
    addHabitCrystal(m, 'rhomb', [-0.12, -0.18, 0.04], eulerAxes(0.16, 0.42, 0.22), 0.58, 0.22, p, rng, matGem);
    addHabitCrystal(m, 'rhomb', [0.16, -0.16, -0.04], eulerAxes(-0.24, -0.58, -0.18), 0.52, 0.20, p, rng, matGem);
    addHabitCrystal(m, 'rhomb', [0.02, -0.22, 0.22], eulerAxes(0.32, 0.18, -0.12), 0.32, 0.13, p, rng, matGem);
    rawSlots = makeRingSlots(12, 0.52, -0.16, 0.46, 0.60);
  } else if (form === 'rubyBarrel') {
    m.addRockBase([0, -0.32, 0], [0.72, 0.34, 0.58], p.seed, mCol, matRock);
    addHabitCrystal(m, 'hexPrism', [-0.04, -0.16, 0.02], eulerAxes(0.26, 0.38, -0.32), 0.72, 0.24, p, rng, matGem);
    addHabitCrystal(m, 'hexPrism', [0.28, -0.22, 0.14], eulerAxes(-0.18, 0.6, -0.44), 0.38, 0.13, p, rng, matGem);
    rawSlots = makeRingSlots(12, 0.54, -0.14, 0.46, 0.62);
  } else if (form === 'tourmalinePair') {
    // Tall watermelon prism + tilted cross-section slice showing pink core & green rind
    addHabitCrystal(m, 'tourmalinePrism', [-0.26, -0.56, 0], eulerAxes(0.06, 0.2, 0.10), 1.18, 0.20, p, rng, matGem);
    const sliceAx = eulerAxes(1.18, -0.28, 0.18);
    m.addPrism(6, 0.32, 0.32, 0.12, sliceAx, [0.30, -0.06, 0.08], c1, matGem);
    m.addPrism(6, 0.25, 0.25, 0.132, sliceAx, [0.30, -0.06, 0.08], c3, matGem);
    m.addPrism(6, 0.20, 0.20, 0.144, sliceAx, [0.30, -0.06, 0.08], c2, matGem);
    rawSlots = makeRingSlots(12, 0.48, -0.24, 0.36, 0.70);
  } else if (form === 'realgarBlades') {
    m.addRockBase([0, -0.36, 0], [0.68, 0.28, 0.54], p.seed, mCol, matRock);
    const blades = [
      [[0, -0.22, 0], [0.08, 0.2, 0.08], 0.80, 0.15],
      [[-0.26, -0.24, 0.12], [0.24, -0.3, 0.44], 0.58, 0.12],
      [[0.26, -0.24, 0.08], [-0.18, 0.5, -0.40], 0.54, 0.11],
      [[0.10, -0.26, -0.22], [-0.38, 0.2, -0.18], 0.48, 0.10],
      [[-0.14, -0.26, -0.18], [-0.30, 0.6, 0.30], 0.42, 0.09],
      [[0.02, -0.24, 0.26], [0.42, 0.1, 0.16], 0.40, 0.085],
    ];
    for (const [pos, rot, h, r] of blades) {
      addHabitCrystal(m, 'blade', pos, eulerAxes(...rot), h, r, p, rng, matGem);
    }
    rawSlots = makeRingSlots(12, 0.52, -0.18, 0.44, 0.64);
  } else if (form === 'labradoriteSlab') {
    m.addRockBase([0, 0, -0.14], [0.70, 0.60, 0.28], p.seed, mCol, matRock, 16, 12);
    m.addRockBase([0, 0.02, 0.14], [0.56, 0.48, 0.18], p.seed + 5, c2, matLab, 18, 12);
    rawSlots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { pos: [Math.cos(a) * 0.46, Math.sin(a) * 0.38, 0.22], dir: vNorm([Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.9]), baseScale: 0.60 };
    });
  } else if (form === 'blackOpalSeam') {
    m.addRockBase([0, 0, -0.10], [0.72, 0.58, 0.38], p.seed, mCol, matRock, 16, 12);
    m.addSphere([0.04, 0.04, 0.22], [0.46, 0.38, 0.24], c1, matOpal, 14, 10, { flat: true });
    m.addSphere([-0.24, -0.12, 0.24], [0.22, 0.18, 0.14], c1, matOpal, 10, 8, { flat: true });
    rawSlots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { pos: [Math.cos(a) * 0.44, Math.sin(a) * 0.34, 0.24], dir: vNorm([Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.9]), baseScale: 0.60 };
    });
  } else if (form === 'stibniteSwords') {
    m.addRockBase([0, -0.44, 0], [0.48, 0.22, 0.42], p.seed, mCol, matRock);
    for (let i = 0; i < 16; i++) {
      const spread = (i / 15) * Math.PI * 2;
      const fan = i < 4 ? 0.18 : (i < 10 ? 0.46 : 0.72);
      const axes = eulerAxes(Math.sin(spread) * fan, spread, -Math.cos(spread) * fan);
      addHabitCrystal(m, 'sword', [0, -0.34, 0], axes, 0.78 + (i % 3) * 0.20, 0.088 + (i % 2) * 0.028, p, rng, matMetal);
    }
    rawSlots = makeRingSlots(12, 0.38, -0.26, 0.34, 0.75);
  } else if (form === 'galenaCubes') {
    m.addRockBase([0, -0.34, 0], [0.64, 0.26, 0.54], p.seed, mCol, matRock);
    const cubes = [
      [[0, 0.08, 0], 0.48, [0.16, 0.42, 0.12]],
      [[-0.32, -0.06, 0.16], 0.38, [0.08, -0.22, 0.18]],
      [[0.34, -0.04, -0.10], 0.36, [-0.14, 0.58, -0.12]],
      [[-0.12, -0.10, -0.30], 0.34, [0.24, 0.18, 0.22]],
      [[0.18, 0.18, 0.26], 0.30, [-0.26, 0.44, 0.08]],
      [[0.22, -0.20, 0.26], 0.26, [0.12, 0.12, -0.24]],
    ];
    for (const [pos, sz, rot] of cubes) {
      m.addCube([sz, sz, sz], eulerAxes(...rot), pos, vLerp(c1, c3, 0.3 + rng() * 0.45), matMetal);
    }
    rawSlots = makeRingSlots(12, 0.50, -0.12, 0.44, 0.58);
  } else {
    // diamondOcta: sharp transparent adamantine octahedron nestled inside dark kimberlite
    m.addRockBase([0, -0.12, -0.10], [0.70, 0.56, 0.54], p.seed, mCol, matRock, 16, 12);
    m.addOctahedron(0.38, 0.46, 0.38, eulerAxes(0.28, 0.52, -0.16), [0.02, 0.14, 0.22], c2, matDia);
    rawSlots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { pos: [Math.cos(a) * 0.46, -0.04 + Math.sin(a) * 0.36, 0.18], dir: vNorm([Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.88]), baseScale: 0.56 };
    });
  }

  const fin = m.finalize(0.95);
  const { cx, cy, cz, s } = fin.norm;
  const growthSlots = rawSlots.map((sl) => ({
    pos: [(sl.pos[0] - cx) * s, (sl.pos[1] - cy) * s, (sl.pos[2] - cz) * s],
    dir: vNorm(sl.dir),
    baseScale: sl.baseScale * s * 0.92,
  }));
  return { ...fin, growthSlots };
}

// ============================================================
// GLSL SHADERS
// ============================================================
const MESH_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aMat;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform float uTime;
uniform vec4 uAnim; // x=mode, y=amp, z=freq, w=phase
out vec3 vNorm;
out vec3 vWorldPos;
out vec3 vObjPos;
out vec3 vCol;
out vec4 vMat;
void main(){
  vec3 pos = aPos;
  int mode = int(uAnim.x + 0.5);
  if (mode == 1) {
    float w = sin(pos.x * 6.5 - uTime * uAnim.z + uAnim.w);
    float tailMask = smoothstep(-0.35, 0.45, pos.x);
    pos.y += w * uAnim.y * (0.35 + 0.85 * tailMask);
    pos.z += cos(pos.x * 6.5 - uTime * uAnim.z + uAnim.w) * uAnim.y * 0.45 * tailMask;
  } else if (mode == 2) {
    float ph = pos.x * 5.2 - uTime * uAnim.z + uAnim.w;
    pos.y += sin(ph) * uAnim.y;
    pos.z += cos(ph) * uAnim.y * 0.55;
  } else if (mode == 3) {
    float r = length(pos);
    float breath = 1.0 + sin(uTime * uAnim.z + uAnim.w + pos.y * 3.8) * uAnim.y * (0.45 + 0.85 * r);
    pos *= breath;
    pos.x += sin(uTime * uAnim.z * 1.4 + pos.y * 6.0 + uAnim.w) * uAnim.y * 0.35 * max(0.0, r - 0.35);
  } else if (mode == 4) {
    pos *= 1.0 + sin(uTime * uAnim.z + uAnim.w + pos.x * 3.0) * uAnim.y;
  }
  mat4 mv = uView * uModel;
  vec4 mvPos = mv * vec4(pos, 1.0);
  vWorldPos = mvPos.xyz;
  vObjPos = aPos;
  vNorm = normalize(transpose(inverse(mat3(mv))) * aNorm);
  vCol = aCol;
  vMat = aMat;
  gl_Position = uProj * mvPos;
}`;

const MESH_FS = `#version 300 es
precision highp float;
in vec3 vNorm;
in vec3 vWorldPos;
in vec3 vObjPos;
in vec3 vCol;
in vec4 vMat;
uniform float uTime;
uniform float uSeed;
uniform vec4 uFX; // x=pulse, y=flash, z=spinSpeed, w=extra
out vec4 fragColor;

float hash3(vec3 p){
  p = fract(p * 0.1031 + uSeed * 0.013);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i+vec3(1,0,0)), f.x),
        mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x),
        mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p){
  return 0.55 * vnoise(p) + 0.30 * vnoise(p * 2.13 + 4.1) + 0.15 * vnoise(p * 4.27 - 1.7);
}

void main(){
  vec3 Ngeom = normalize(vNorm) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(-vWorldPos);
  float ndv = clamp(dot(Ngeom, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.3);

  float rough = vMat.x;
  float metal = vMat.y;
  float alpha = vMat.z;
  int style = int(vMat.w + 0.5);

  vec3 base = pow(max(vCol, vec3(0.0)), vec3(2.2));
  vec3 N = Ngeom;
  float ao = 1.0;

  if (style == 6) {
    // Dengue Virus: refined cerulean-blue & warm ochre-gold interlocking herringbone parquet
    vec3 dir = normalize(vObjPos);
    float u = (atan(dir.z, dir.x) / 6.2831853 + 0.5) * 14.0;
    float v = (asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265 + 0.5) * 7.5;
    vec2 cell = floor(vec2(u, v));
    vec2 f = fract(vec2(u, v));
    float parity = mod(cell.x + cell.y, 2.0);
    vec2 rotF = parity < 0.5 ? vec2(f.x + f.y - 1.0, f.y - f.x) : vec2(f.x - f.y, f.x + f.y - 1.0);
    float bar = smoothstep(0.06, 0.14, abs(fract(rotF.x * 2.0) - 0.5)) * smoothstep(0.04, 0.12, 0.48 - abs(rotF.y));
    float isGold = smoothstep(0.25, 0.72, bar);
    vec3 cobalt = pow(vec3(0.18, 0.36, 0.60), vec3(2.2)) * (0.82 + 0.34 * fbm3(dir * 24.0));
    vec3 gold = pow(vec3(0.84, 0.67, 0.30), vec3(2.2)) * (0.86 + 0.26 * fbm3(dir * 30.0));
    base = mix(cobalt, gold, isGold);
    ao = 0.54 + 0.46 * isGold;
  } else if (style == 0 || style == 5) {
    // Cryo-EM sculpted molecular pebble micro-bump & cavity AO
    float eps = 0.04;
    vec3 bp = vObjPos * 19.0;
    float h0 = fbm3(bp);
    vec3 g = vec3(fbm3(bp+vec3(eps,0,0))-h0, fbm3(bp+vec3(0,eps,0))-h0, fbm3(bp+vec3(0,0,eps))-h0) / eps;
    float bumpAmt = (style == 5) ? 0.022 : 0.056;
    N = normalize(Ngeom - (g - Ngeom * dot(g, Ngeom)) * bumpAmt);
    ao = 0.48 + 0.64 * h0;
    base *= 0.82 + 0.36 * h0;
  } else if (style == 2) {
    float nMicro = fbm3(vObjPos * 18.0);
    base *= 0.86 + 0.28 * nMicro;
  } else if (style == 4) {
    // Malachite concentric velvety emerald banding
    float band = 0.5 + 0.5 * sin(length(vObjPos * 18.0 + vec3(fbm3(vObjPos * 6.5) * 2.4)) * 3.0);
    vec3 darkM = pow(vec3(0.04, 0.26, 0.12), vec3(2.2));
    vec3 lightM = pow(vec3(0.28, 0.80, 0.48), vec3(2.2));
    base = mix(darkM, lightM, smoothstep(0.20, 0.84, band));
  }

  vec3 L1 = normalize(vec3(-0.55, 0.72, 0.82));
  vec3 L2 = normalize(vec3(0.78, 0.28, -0.64));
  vec3 L3 = normalize(vec3(0.22, -0.80, 0.46));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float diff3 = max(dot(N, L3), 0.0);
  vec3 H1 = normalize(L1 + V);
  float shin = mix(96.0, 14.0, rough * rough);
  float spec1 = pow(max(dot(N, H1), 0.0), shin);

  vec3 col;
  float outA = alpha;

  if (style == 1) {
    // True Darkfield Microscopy Translucent Glass-Gel Membrane (rich chromatic glow + crisp rim!)
    float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
    vec3 satBase = max(mix(vec3(lum), base, 1.38), vec3(0.0));
    float wallThickness = pow(1.0 - ndv, 1.35);
    float crispEdge = pow(1.0 - ndv, 3.2);
    if (gl_FrontFacing) {
      vec3 rimGlow = satBase * (wallThickness * 2.65)
                   + mix(satBase * 1.45, vec3(0.95, 0.99, 1.0), 0.32) * (crispEdge * 2.05);
      vec3 wetSpec = vec3(1.0) * pow(max(dot(N, H1), 0.0), 44.0) * 0.85;
      col = satBase * (0.28 + 0.78 * diff1 + 0.24 * diff3) + rimGlow + wetSpec;
      outA = clamp(alpha * (0.36 + 0.98 * wallThickness) + 0.22 * spec1, 0.14, 0.94);
    } else {
      col = satBase * (0.20 + 0.38 * diff1 + 1.15 * wallThickness);
      outA = clamp(alpha * (0.24 + 0.58 * wallThickness), 0.08, 0.56);
    }
  } else if (style == 7) {
    // Darkfield luminous internal pearl / endospore / organelle / flagellum
    float coreLift = 0.20 + 0.80 * ndv;
    col = base * (0.26 + 1.05 * diff1 + 0.40 * coreLift) + vec3(1.0) * spec1 * 0.70 + base * fresnel * 0.48;
    outA = 1.0;
  } else if (style == 3) {
    // Vitreous Gemstone Crystal (sharp facet contrast + deep internal fire + crisp specular)
    vec3 R = reflect(-V, N);
    float strip = smoothstep(0.46, 0.95, R.y * 0.65 + R.x * 0.35) * 0.72;
    float specGem = pow(max(dot(N, H1), 0.0), 120.0) * 1.65;
    float subGlow = pow(1.0 - ndv, 1.8);
    col = base * (0.10 + 0.94 * diff1 + 0.28 * diff2 + 0.16 * diff3)
        + base * subGlow * 0.72
        + vec3(0.98, 0.99, 1.0) * (specGem + strip * 0.52);
  } else if (style == 4) {
    // Malachite silky anisotropic velvet
    float sheen = pow(max(dot(N, H1), 0.0), 28.0) * 0.58;
    col = base * (0.16 + 1.08 * diff1 + 0.28 * diff2) + vec3(0.68, 0.96, 0.78) * sheen + base * fresnel * 0.44;
  } else if (style == 8) {
    // Labradorite angle-dependent thin-film peacock iridescence
    float ang = ndv * 3.4 + fbm3(vObjPos * 5.0) * 1.4;
    vec3 irid = mix(
      pow(vec3(0.08, 0.48, 0.96), vec3(2.2)),
      mix(pow(vec3(0.10, 0.92, 0.78), vec3(2.2)), pow(vec3(0.98, 0.78, 0.22), vec3(2.2)), smoothstep(0.55, 0.92, fract(ang))),
      0.5 + 0.5 * sin(ang * 2.1)
    );
    float flash = smoothstep(0.18, 0.78, sin(ang * 1.65) * 0.5 + 0.5);
    vec3 darkLab = pow(vec3(0.12, 0.14, 0.18), vec3(2.2));
    col = darkLab * (0.20 + 0.75 * diff1) + irid * flash * (0.65 + 0.85 * diff1) + vec3(0.96, 0.98, 1.0) * pow(max(dot(N, H1), 0.0), 92.0) * 1.15;
  } else if (style == 9) {
    // Precious Black Opal organic play-of-color diffraction flashes on midnight stone
    vec3 warp = vObjPos * 4.6 + vec3(fbm3(vObjPos * 6.0), fbm3(vObjPos * 6.0 + 5.2), fbm3(vObjPos * 6.0 - 3.7)) * 1.45;
    vec3 cell = floor(warp);
    float cellHue = hash3(cell);
    vec3 specHue = 0.5 + 0.5 * cos(6.28318 * (cellHue * 0.85 + 0.35 + ndv * 0.65 + vec3(0.0, 0.33, 0.67)));
    float patchNoise = fbm3(vObjPos * 6.8 + cellHue * 3.5);
    float spark = smoothstep(0.56, 0.82, patchNoise * 0.85 + (0.5 + 0.5 * sin(ndv * 6.5 + cellHue * 9.0)) * 0.22);
    vec3 ob = pow(vec3(0.04, 0.05, 0.08), vec3(2.2));
    col = ob * (0.28 + 0.72 * diff1) + specHue * spark * 1.25 + vec3(0.85, 0.92, 1.0) * pow(max(dot(N, H1), 0.0), 110.0) * 1.0;
  } else if (style == 10) {
    // Natural Diamond adamantine dispersion fire (internal pavilion glint + crisp icy contrast)
    vec3 icyBase = pow(vec3(0.24, 0.36, 0.50), vec3(2.2));
    vec3 R = reflect(-V, N);
    float pav = abs(sin((R.x * 7.5 + R.y * 5.2) + vObjPos.x * 8.0)) * abs(cos((R.z * 6.5 - R.x * 4.5) + vObjPos.y * 8.0));
    float internalFire = smoothstep(0.42, 0.88, pav);
    vec3 Hr = normalize(normalize(vec3(-0.74, 0.44, 0.82)) + V);
    vec3 Hg = normalize(normalize(vec3(-0.46, 0.72, 0.82)) + V);
    vec3 Hb = normalize(normalize(vec3(-0.18, 0.88, 0.82)) + V);
    vec3 disp = vec3(
      pow(max(dot(N, Hr), 0.0), 42.0),
      pow(max(dot(N, Hg), 0.0), 50.0),
      pow(max(dot(N, Hb), 0.0), 58.0)
    ) * 1.95;
    vec3 pavColor = mix(pow(vec3(0.08, 0.14, 0.24), vec3(2.2)), pow(vec3(0.76, 0.89, 1.0), vec3(2.2)), internalFire);
    float edgeGlint = pow(1.0 - ndv, 2.2) * 1.1;
    col = mix(icyBase, pavColor, 0.65) * (0.30 + 0.65 * diff1 + 0.22 * diff2)
        + disp * (0.45 + 0.85 * internalFire)
        + vec3(0.95, 0.98, 1.0) * (edgeGlint + pow(max(dot(N, H1), 0.0), 140.0) * 1.35);
  } else if (style == 5) {
    // Cryo-EM brushed metallic-pewter (T4 Phage, VSV, HSV-1/HBV cores)
    vec3 R = reflect(-V, N);
    float strip = smoothstep(0.35, 0.90, R.y * 0.65 + R.x * 0.35) * 0.52;
    vec3 specTint = mix(vec3(0.96, 0.98, 1.0), base * 1.25, metal);
    col = base * ao * (0.16 + 0.94 * diff1 + 0.24 * diff2 + 0.12 * diff3)
        + specTint * (spec1 * 0.95 + strip)
        + base * fresnel * 0.38;
  } else if (style == 2) {
    // Metallic pyrite cubes, gold, stibnite, galena, magnetite octahedra
    vec3 R = reflect(-V, N);
    float strip = smoothstep(0.42, 0.92, R.y * 0.6 + R.x * 0.4) * 0.92;
    vec3 specTint = mix(vec3(1.0, 0.98, 0.92), base * 1.35, metal);
    col = base * (1.0 - metal * 0.72) * (0.12 + 1.15 * diff1 + 0.22 * diff2)
        + specTint * (spec1 * 1.35 + strip);
  } else {
    // style 0 & 6: Cryo-EM sculpted matte organic / molecular ceramic
    float wrap = clamp((dot(N, L1) + 0.22) / 1.22, 0.0, 1.0);
    vec3 cryoRim = base * fresnel * 0.38;
    col = base * ao * (0.14 + 1.08 * wrap + 0.20 * diff2 + 0.16 * diff3)
        + vec3(0.98, 0.98, 0.99) * spec1 * 0.22
        + cryoRim;
  }

  // Interactive bioluminescence pulse + birth/nucleation gleam flash
  col += base * (uFX.x * 0.55) + vec3(0.45, 0.55, 0.60) * uFX.y;

  // ACES filmic tone curve + proper Linear -> sRGB encoding
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, outA);
}`;

const EXO_VS = `#version 300 es
in vec2 p;
out vec2 vUv;
void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const EXO_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform int uType;
uniform float uSeed, uTilt, uRadius, uEll, uAtmW, uClouds, uZoom, uTime;
uniform float uRingIn, uRingOut;
uniform vec2 uRes;
uniform vec3 uC1, uC2, uC3, uAtm, uLight;
uniform mat3 uRotInv;

float hash31(vec3 p){
  p = fract(p * 0.1031 + uSeed * 0.0173);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i+vec3(0,0,0)),hash31(i+vec3(1,0,0)),f.x),
        mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x), f.y),
    mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),
        mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x), f.y),
    f.z
  );
}

float fbm(vec3 p){
  float v = 0.0, a = 0.50;
  mat3 m = mat3(0.80, 0.60, 0.0, -0.60, 0.80, 0.0, 0.0, 0.0, 1.0);
  for(int i=0; i<5; i++){
    v += a * noise3(p);
    p = m * p * 2.08 + vec3(1.7, -2.3, 0.9);
    a *= 0.5;
  }
  return v;
}

float ridged(vec3 p){
  float v = 0.0, a = 0.52;
  mat3 m = mat3(0.80, 0.60, 0.0, -0.60, 0.80, 0.0, 0.0, 0.0, 1.0);
  for(int i=0; i<4; i++){
    float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = m * p * 2.12 + vec3(3.1, 1.2, -1.9);
    a *= 0.5;
  }
  return v;
}

vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

void shadeSurface(vec3 np, vec3 L, out vec3 albedo, out vec3 emit, out float spec, out float cloudAmt){
  vec3 sp = np;
  sp.xy = rot2(sp.xy, uTilt * 0.45);
  sp.xz = rot2(sp.xz, uSeed * 0.7);
  emit = vec3(0.0); spec = 0.0; cloudAmt = 0.0; albedo = uC1;
  float ndl = dot(np, L);
  vec3 sc = sp;
  sc.xz = rot2(sc.xz, uTime * 0.035);

  if (uType == 0) {
    vec3 w1 = vec3(fbm(sp*2.2), fbm(sp*2.2+5.2), fbm(sp*2.2-3.1));
    float h = fbm(sp * 2.6 + w1 * 0.95);
    float polar = smoothstep(0.75, 0.93, abs(np.y) + (h-0.5)*0.18);
    float land = smoothstep(0.495, 0.515, h);
    float dry = fbm(sp * 5.0 + 11.0);
    float mtn = ridged(sp * 8.5);
    vec3 oceanCol = mix(uC1 * 0.65, uC1 * 1.48, smoothstep(0.32, 0.50, h));
    vec3 landCol = mix(uC2, uC3, smoothstep(0.38, 0.68, dry));
    landCol = mix(landCol, vec3(0.84, 0.84, 0.82), smoothstep(0.64, 0.88, mtn * smoothstep(0.55, 0.72, h)));
    albedo = mix(oceanCol, landCol, land);
    albedo = mix(albedo, vec3(0.90, 0.94, 0.98), polar);
    spec = (1.0 - land) * (1.0 - polar) * 0.34;
    vec3 cp = vec3(sc.x * 2.2, sc.y * 3.1, sc.z * 2.2) + vec3(fbm(sc*3.6), fbm(sc*3.6+2.1)*0.4, fbm(sc*3.6+7.0)) * 1.05;
    cloudAmt = smoothstep(1.0 - uClouds * 0.78, 1.0 - uClouds * 0.16, fbm(cp));
  } else if (uType == 1) {
    vec3 wp = sp * 2.8 + vec3(fbm(sp*1.9), fbm(sp*1.9+3.0), 0.0) * 0.55;
    float h = fbm(wp);
    float cr = ridged(sp * 8.0);
    float basalt = smoothstep(0.42, 0.66, fbm(sp * 3.6 + 9.0));
    albedo = mix(uC2, uC3, h);
    albedo = mix(albedo, uC1, basalt * 0.68);
    float canyon = exp(-pow((np.y + 0.04 + sin(np.x*5.2)*0.035)*14.0, 2.0)) * smoothstep(-0.52, -0.10, np.x) * smoothstep(0.52, 0.12, np.x);
    albedo = mix(albedo, uC1 * 0.30, canyon * (0.7 + 0.3*cr));
    albedo *= 0.82 + 0.28 * cr;
    float polar = smoothstep(0.84, 0.94, abs(np.y) + (h-0.5)*0.10);
    albedo = mix(albedo, vec3(0.95, 0.92, 0.88), polar);
    cloudAmt = smoothstep(0.68, 0.90, fbm(sc * 4.5 + 2.0)) * uClouds * 0.65;
  } else if (uType == 2) {
    float sub = dot(np, normalize(L));
    float iceNoise = fbm(sp * 4.6) * 0.24 + ridged(sp * 8.0) * 0.12;
    float eye = smoothstep(0.30, 0.62, sub + iceNoise - 0.10);
    vec3 ocean = mix(uC1 * 0.65, uC1 * 1.45, fbm(sp * 3.8 + 4.0));
    vec3 ice = mix(uC3 * 0.78, uC2, smoothstep(-0.22, 0.44, sub + iceNoise));
    ice *= 0.84 + 0.24 * ridged(sp * 9.0);
    albedo = mix(ice, ocean, eye);
    spec = eye * 0.32;
    cloudAmt = smoothstep(0.54, 0.82, fbm(sc * 4.0 + fbm(sc*2.6)*0.8)) * uClouds * (0.35 + 0.7 * eye);
  } else if (uType == 3) {
    vec3 wp = sp * 2.8 + vec3(fbm(sp*2.4), fbm(sp*2.4+4.1), fbm(sp*2.4-2.0)) * 0.85;
    float h = fbm(wp);
    float land = smoothstep(0.48, 0.515, h);
    vec3 sea = mix(uC1 * 0.65, uC1 * 1.42, smoothstep(0.28, 0.49, h));
    vec3 cont = mix(uC2, uC3, fbm(sp * 5.8 + 3.0)) * (0.86 + 0.22 * ridged(sp * 8.2));
    albedo = mix(sea, cont, land);
    float polar = smoothstep(0.79, 0.94, abs(np.y) + (h-0.5)*0.14);
    albedo = mix(albedo, vec3(0.90, 0.87, 0.84), polar * 0.85);
    spec = (1.0 - land) * 0.28;
    cloudAmt = smoothstep(0.56, 0.84, fbm(sc*3.6 + fbm(sc*2.2)*0.9)) * uClouds * 1.05;
  } else if (uType == 4) {
    float w = fbm(vec3(sp.x*1.9, sp.y*4.8, sp.z*1.9) + fbm(sp*2.8)*0.75);
    float bands = 0.5 + 0.5 * sin(np.y * 11.0 + fbm(sp*3.2)*2.6);
    albedo = mix(uC1, uC2, mix(w, bands, 0.36));
    spec = 0.30;
    vec3 swirl = vec3(sc.x*2.6 + sin(sc.y*4.5)*0.6, sc.y*3.4, sc.z*2.6);
    cloudAmt = smoothstep(0.52, 0.84, fbm(swirl + fbm(sc*3.4)*0.95)) * uClouds * 0.92;
  } else if (uType == 5 || uType == 18) {
    float turb = fbm(sc * 4.2);
    float warp = fbm(vec3(sc.x*2.0, sc.y*7.8, sc.z*2.0) + turb * 1.35);
    float lat = np.y + (warp - 0.5) * 0.26;
    float b1 = 0.5 + 0.5 * sin(lat * (uType == 18 ? 26.0 : 22.0) + turb * 2.1);
    float b2 = 0.5 + 0.5 * cos(lat * 12.0 - warp * 2.4);
    albedo = mix(uC1, uC2, smoothstep(0.16, 0.84, b1));
    albedo = mix(albedo, uC3, smoothstep(0.54, 0.92, b2) * uClouds);
    float oval = exp(-pow((np.y + 0.16)*8.5, 2.0) - pow((np.x - 0.18)*4.5, 2.0));
    albedo = mix(albedo, uC3 * 1.06, oval * 0.45);
    if (uType == 18) emit = mix(uC2, uC3, b1) * 0.14;
    cloudAmt = smoothstep(0.56, 0.94, warp) * 0.20;
  } else if (uType == 6) {
    float turb = fbm(sc * 3.4);
    float h1 = fbm(vec3(sc.x*1.8, sc.y*5.6, sc.z*1.8) + turb * 1.15);
    float band = 0.5 + 0.5 * sin((np.y + (h1 - 0.5)*0.22) * 14.0);
    albedo = mix(uC1, uC2, smoothstep(0.15, 0.85, band * 0.65 + h1 * 0.45));
    albedo = mix(albedo, uC3, smoothstep(0.62, 0.95, h1) * 0.52);
    cloudAmt = smoothstep(0.50, 0.90, h1) * 0.28;
  } else if (uType == 7) {
    float h = fbm(sp * 3.8 + fbm(sp*2.2)*0.5);
    albedo = mix(uC1, uC2, h);
    float crack = smoothstep(0.62, 0.90, ridged(sp * 5.2) * (1.0 - abs(np.y)*0.72));
    emit = uC3 * crack * (0.95 + 0.25 * sin(uTime * 1.6));
  } else if (uType == 8) {
    float day = smoothstep(-0.24, 0.42, ndl);
    float swirl = fbm(vec3(sc.x*2.6, sc.y*7.0, sc.z*2.6) + fbm(sc*3.4)*1.0);
    float rCloud = ridged(vec3(sc.x*3.4, sc.y*9.0, sc.z*3.4));
    vec3 nightCol = mix(uC1, uC2 * 0.52, smoothstep(0.58, 0.92, swirl));
    vec3 dayCol = mix(uC2 * 0.85, uC3, smoothstep(0.28, 0.88, swirl * day + 0.15));
    albedo = uC1;
    emit = mix(nightCol * 0.55, dayCol * 0.94, day);
    float term = exp(-pow((ndl + 0.04) * 4.2, 2.0)) * smoothstep(0.45, 0.85, rCloud);
    emit += vec3(0.96, 0.72, 0.44) * term * 0.75;
  } else if (uType == 9) {
    float r1 = ridged(sp * 4.8 + fbm(sp*2.1)*0.45);
    float r2 = ridged(sp * 9.0 + 3.0);
    float river = clamp(smoothstep(0.64, 0.86, r1) + smoothstep(0.74, 0.94, r2) * 0.55, 0.0, 1.0);
    float dayBoost = 0.55 + 0.65 * smoothstep(-0.35, 0.65, ndl);
    albedo = uC1 * (0.85 + 0.4 * fbm(sp*6.0));
    emit = mix(uC2, uC3, smoothstep(0.35, 0.95, river)) * river * dayBoost * (1.1 + 0.15 * sin(uTime * 1.4));
  } else if (uType == 10) {
    float day = smoothstep(-0.18, 0.46, ndl);
    float r = ridged(sp * 5.8 + fbm(sp*2.4)*0.55);
    float crust = smoothstep(0.32, 0.62, fbm(sp * 4.8 + 7.0));
    float lava = mix(smoothstep(0.68, 0.92, r) * 0.58, (0.35 + 0.65 * r) * (1.0 - crust * 0.58), day);
    albedo = uC1 * (0.8 + 0.3 * r);
    emit = mix(uC2, uC3, clamp(lava, 0.0, 1.0)) * lava * (0.36 + 0.92 * day);
  } else if (uType == 11) {
    float turb = fbm(sc * 4.2);
    float swirl = fbm(vec3(sc.x*2.4, sc.y*6.2, sc.z*2.4) + turb * 1.5);
    float hot = smoothstep(-0.45, 0.65, ndl + (swirl - 0.5)*0.55);
    float band = 0.5 + 0.5 * sin((np.y + (swirl - 0.5)*0.32) * 14.0);
    albedo = uC2 * 0.45;
    vec3 coolIon = mix(uC2, uC3, smoothstep(0.35, 0.88, swirl));
    vec3 goldPlasma = mix(uC1, uC3, smoothstep(0.45, 0.96, band * hot));
    emit = mix(goldPlasma, coolIon, smoothstep(0.30, 0.82, band * 0.7 + (1.0 - hot)*0.4)) * (0.68 + 0.34 * hot);
  } else if (uType == 12) {
    float b = fbm(vec3(sp.x*2.6, sp.y*5.2, sp.z*2.6));
    float crack = smoothstep(0.56, 0.88, ridged(sp * 4.5));
    float nose = smoothstep(0.20, 0.95, -np.x);
    albedo = uC1;
    emit = mix(uC2, uC3, clamp(b*0.6 + nose*0.6, 0.0, 1.0)) * (crack * 0.68 + nose * 0.72);
  } else if (uType == 13) {
    float w = fbm(vec3(sc.x*2.1, sc.y*6.4, sc.z*2.1) + fbm(sc*3.4)*0.9);
    float band = 0.5 + 0.5 * sin(np.y * 15.0 + w * 2.8);
    albedo = mix(uC1, uC2, band);
    albedo = mix(albedo, uC3, smoothstep(0.58, 0.90, w) * 0.48);
  } else if (uType == 14) {
    float w = fbm(vec3(sc.x*2.4, sc.y*5.4, sc.z*2.4) + fbm(sc*3.0)*0.7);
    float band = 0.5 + 0.5 * sin(np.y * 12.0 + w * 2.2);
    albedo = mix(uC1, uC2, band * 0.55);
    albedo = mix(albedo, uC3, smoothstep(0.52, 0.86, w) * 0.52);
  } else if (uType == 15) {
    float r = ridged(sp * 6.8);
    float h = fbm(sp * 4.0);
    albedo = mix(uC1, uC2, h) * (0.76 + 0.34 * r);
    float polarBand = exp(-pow((abs(np.y) - 0.60)*6.5, 2.0));
    float curtain = smoothstep(0.40, 0.82, fbm(vec3(np.x*7.5, np.y*2.0 + uTime * 0.15, np.z*7.5)));
    emit = uC3 * polarBand * curtain * 1.45;
  } else if (uType == 16) {
    vec3 w0 = vec3(fbm(sc*2.4), fbm(sc*2.4+4.2), fbm(sc*2.4-2.1));
    float w = fbm(vec3(sc.x*2.3, sc.y*5.8, sc.z*2.3) + w0 * 1.45);
    float eddy = ridged(sc * 4.4 + w0 * 0.8);
    float band = 0.5 + 0.5 * sin((np.y + (w - 0.5)*0.42) * 16.0 + w0.x * 2.4);
    float glow = smoothstep(0.28, 0.82, band * 0.58 + eddy * 0.42);
    albedo = uC1 * 0.45;
    emit = mix(uC1, mix(uC2, uC3, smoothstep(0.48, 0.94, glow)), glow) * 1.05;
  } else {
    float h = fbm(sp * 3.4 + fbm(sp*2.0)*0.4);
    float cr = ridged(sp * 8.2);
    albedo = mix(uC1, uC2, h);
    albedo = mix(albedo, uC3, smoothstep(0.56, 0.88, cr) * 0.62);
    spec = 0.16;
  }
}

float raySphere(vec3 ro, vec3 rd, vec3 rad){
  vec3 roS = ro / rad;
  vec3 rdS = rd / rad;
  float a = dot(rdS, rdS);
  float b = dot(roS, rdS);
  float c = dot(roS, roS) - 1.0;
  float disc = b*b - a*c;
  if (disc < 0.0) return -1.0;
  return (-b - sqrt(disc)) / a;
}

vec4 shadeRings(vec3 hitP, vec3 L){
  float rr = length(hitP.xz);
  if (rr < uRingIn || rr > uRingOut) return vec4(0.0);
  float u = (rr - uRingIn) / (uRingOut - uRingIn);
  float du = fwidth(u);
  float aa1 = exp(-0.5 * pow(34.0 * du, 2.0));
  float aa2 = exp(-0.5 * pow(72.0 * du, 2.0));
  float bands = 0.5 + 0.5 * (
    0.50 * sin(u * 16.0 - 0.4) +
    0.35 * sin(u * 34.0 + 1.1) * aa1 +
    0.15 * sin(u * 72.0 + uSeed) * aa2
  );
  float gap1 = smoothstep(0.018, 0.044 + du, abs(u - 0.35));
  float gap2 = smoothstep(0.015, 0.036 + du, abs(u - 0.65));
  float gap3 = smoothstep(0.012, 0.030 + du, abs(u - 0.84));
  float edgeFade = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.89, u);
  float density = clamp(edgeFade * gap1 * gap2 * gap3 * (0.56 + 0.38 * bands), 0.0, 0.94);
  vec3 col = mix(vec3(0.62, 0.46, 0.28), vec3(1.00, 0.90, 0.68), bands * 0.68 + (1.0 - u) * 0.32);
  col = mix(col, vec3(0.88, 0.66, 0.40), smoothstep(0.55, 0.96, u));
  float shT = raySphere(hitP, L, vec3(1.0));
  float shadow = (shT > 0.0) ? 0.18 : 1.0;
  return vec4(col * (0.34 + 0.86 * shadow), density);
}

void main(){
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 uv = (vUv * 2.0 - 1.0);
  uv.x *= aspect;

  bool isRinged = (uType == 18);
  bool isTail = (uType == 12 || uType == 13 || uType == 14);
  float camDist = (isRinged ? 5.15 : (isTail ? 3.95 : 3.25)) / max(0.55, uZoom);

  vec3 ro = uRotInv * vec3(0.0, 0.0, camDist);
  vec3 rd = normalize(uRotInv * vec3(uv, -1.78));
  if (isTail) ro += uRotInv * vec3(0.32, 0.0, 0.0);
  vec3 L = normalize(uLight);
  vec3 V = -rd;
  vec3 rad = vec3(uEll, 1.0, 1.0);

  vec3 outCol = vec3(0.0);
  float outA = 0.0;

  float tClosest = max(0.0, -dot(ro, rd));
  vec3 closestP = ro + rd * tClosest;
  float distC = length(closestP / rad);

  float tailColA = 0.0;
  vec3 tailColRGB = vec3(0.0);
  if (isTail) {
    for (int i = 0; i < 16; i++) {
      float tStep = camDist - 1.4 + float(i) * 0.24;
      vec3 sp = ro + rd * tStep;
      float tx = sp.x;
      if (tx > -0.1 && tx < 3.6) {
        float spread = 0.52 + tx * 0.38;
        float curve = (uType == 12 ? -1.0 : 1.0) * sin(tx * 1.4) * 0.14;
        float rPerp = length(vec2(sp.y - curve, sp.z)) / spread;
        float prof = exp(-rPerp * rPerp * 2.2) * smoothstep(-0.1, 0.45, tx) * exp(-max(0.0, tx - 0.15) * 0.85);
        float wisp = fbm(vec3(sp.x * 1.8 - uTime * 0.25 - uSeed, sp.y * 3.0, sp.z * 3.0));
        float dA = prof * (0.045 + 0.095 * wisp);
        vec3 tc = (uType == 12) ? mix(uC2, uC3, clamp(wisp, 0.0, 1.0)) : mix(uAtm * 0.92, vec3(0.92, 0.98, 1.0), wisp * 0.55);
        tailColRGB += tc * dA;
        tailColA = clamp(tailColA + dA, 0.0, 0.88);
      }
    }
  }

  float tPlanet = raySphere(ro, rd, rad);

  float tRing = -1.0;
  vec4 ringRGBA = vec4(0.0);
  if (isRinged && abs(rd.y) > 0.001) {
    float tr = -ro.y / rd.y;
    if (tr > 0.0) {
      ringRGBA = shadeRings(ro + rd * tr, L);
      if (ringRGBA.a > 0.01) tRing = tr;
    }
  }

  if (isTail && tailColA > 0.005) {
    outCol = tailColRGB / max(0.08, tailColA);
    outA = tailColA;
  }
  if (isRinged && tRing > 0.0 && (tPlanet < 0.0 || tRing > tPlanet)) {
    outCol = mix(outCol, ringRGBA.rgb, ringRGBA.a);
    outA = max(outA, ringRGBA.a);
  }

  if (tPlanet < 0.0 && distC >= 0.98 && distC < 1.9) {
    float dRim = max(0.0, distC - 1.0);
    float halo = exp(-dRim / (uAtmW * 1.45)) * 0.76;
    vec3 rimDir = normalize(closestP);
    float sideLit = (uType == 11 || uType == 15 || uType == 16)
      ? (0.68 + 0.32 * max(0.0, dot(rimDir, L)))
      : (0.24 + 0.76 * smoothstep(-0.45, 0.75, dot(rimDir, L)));
    float hA = clamp(halo * sideLit * 0.92, 0.0, 0.90);
    outCol = mix(outCol, uAtm, hA);
    outA = max(outA, hA);
  }

  if (tPlanet > 0.0) {
    vec3 hp = ro + rd * tPlanet;
    vec3 spN = normalize(hp / rad);
    vec3 N = normalize(hp / (rad * rad));
    float eps = 0.016;
    vec3 bP = spN * 4.2;
    float h0 = fbm(bP);
    vec3 grad = vec3(fbm(bP+vec3(eps,0,0))-h0, fbm(bP+vec3(0,eps,0))-h0, fbm(bP+vec3(0,0,eps))-h0);
    float bScale = (uType == 1 || uType == 9 || uType == 10 || uType == 15 || uType == 17) ? 1.8 : 0.42;
    vec3 Nb = normalize(N - (grad - N * dot(grad, N)) * bScale);

    vec3 albedo, emit; float spec, cloudAmt;
    shadeSurface(spN, L, albedo, emit, spec, cloudAmt);

    float ringShadow = 1.0;
    if (isRinged && abs(L.y) > 0.001) {
      float tSh = -hp.y / L.y;
      if (tSh > 0.0) {
        vec4 sr = shadeRings(hp + L * tSh, L);
        ringShadow = 1.0 - sr.a * 0.72;
      }
    }

    float diff = smoothstep(-0.22, 0.90, dot(Nb, L)) * ringShadow;
    vec3 lightCol = vec3(1.0, 0.97, 0.92);
    if (uSeed > 32.0 && uSeed < 35.0) {
      vec3 L2 = normalize(vec3(0.68, -0.15, 0.72));
      lightCol = lightCol * diff + vec3(0.50, 0.70, 0.96) * smoothstep(-0.15, 0.85, dot(Nb, L2)) * 0.36;
    } else if (uType == 2 || uType == 3 || (uSeed > 12.0 && uSeed < 13.5)) {
      lightCol = vec3(1.0, 0.83, 0.68) * diff;
    } else {
      lightCol *= diff;
    }
    vec3 nightFill = vec3(0.11, 0.14, 0.21);
    vec3 col = albedo * (lightCol + nightFill) + emit;

    if (cloudAmt > 0.01) {
      float cDiff = smoothstep(-0.24, 0.88, dot(N, L)) * ringShadow;
      vec3 cCol = (uType == 2 || uType == 3) ? vec3(0.96, 0.88, 0.82) : vec3(0.94, 0.96, 0.99);
      col = mix(col, cCol * (cDiff + 0.12), clamp(cloudAmt * 0.78, 0.0, 0.90));
      spec *= (1.0 - cloudAmt * 0.85);
    }

    if (spec > 0.01) {
      vec3 H = normalize(L + V);
      float spG = pow(max(0.0, dot(Nb, H)), 18.0) * spec * smoothstep(-0.02, 0.30, dot(N, L));
      col += vec3(0.92, 0.95, 1.00) * spG * 0.36;
    }

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.0);
    float atmLit = (uType == 11 || uType == 15 || uType == 16) ? 0.85 : (0.28 + 0.72 * smoothstep(-0.35, 0.70, dot(N, L)));
    col = mix(col, uAtm * 1.08, clamp(fresnel * atmLit * (0.44 + uAtmW * 2.1), 0.0, 0.85));

    outCol = col;
    outA = 1.0;
  }

  if (isRinged && tRing > 0.0 && (tPlanet < 0.0 || tRing < tPlanet)) {
    outCol = mix(outCol, ringRGBA.rgb, ringRGBA.a);
    outA = max(outA, ringRGBA.a);
  }

  outCol = (outCol * (2.51 * outCol + 0.03)) / (outCol * (2.43 * outCol + 0.59) + 0.14);
  outCol = pow(clamp(outCol, 0.0, 1.0), vec3(1.0 / 1.08));
  fragColor = vec4(outCol, clamp(outA, 0.0, 1.0));
}`;

function compileProgram(gl, vsSrc, fsSrc) {
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Shader compile error: ${log}`);
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${log}`);
  }
  return prog;
}

function mountFallbackViewer(container, specimen, initialView, autoSpin) {
  container.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'viewer3d-fallback';
  const img = document.createElement('img');
  img.src = specimen.image;
  img.alt = specimen.nameZh || specimen.nameEn || '';
  img.draggable = false;
  wrap.appendChild(img);
  container.appendChild(wrap);

  let yaw = initialView?.yaw ?? 0;
  let pitch = initialView?.pitch ?? 0;
  let zoom = initialView?.zoom ?? 1;
  let spinning = autoSpin !== false;
  let dragging = false;
  let sx = 0, sy = 0;
  let raf = 0;

  const draw = () => {
    if (spinning && !dragging) yaw += 0.006;
    const rx = Math.max(-28, Math.min(28, pitch * 45));
    const ry = Math.sin(yaw) * 26;
    img.style.transform = `perspective(700px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(${zoom.toFixed(2)})`;
    raf = requestAnimationFrame(draw);
  };
  const onDown = (e) => { dragging = true; sx = e.clientX; sy = e.clientY; container.classList.add('dragging'); };
  const onMove = (e) => {
    if (!dragging) return;
    yaw += (e.clientX - sx) * 0.012;
    pitch = Math.max(-0.9, Math.min(0.9, pitch + (e.clientY - sy) * 0.01));
    sx = e.clientX; sy = e.clientY;
  };
  const onUp = () => { dragging = false; container.classList.remove('dragging'); };
  const onWheel = (e) => { e.preventDefault(); zoom = Math.max(0.65, Math.min(1.9, zoom + (e.deltaY < 0 ? 0.1 : -0.1))); };

  container.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  container.addEventListener('wheel', onWheel, { passive: false });
  raf = requestAnimationFrame(draw);

  return {
    setAutoSpin(b) { spinning = Boolean(b); },
    setPresetView(p) {
      spinning = false;
      zoom = 1;
      if (p === 'side') { yaw = Math.PI / 2; pitch = 0.05; }
      else if (p === 'top') { yaw = 0; pitch = 0.88; }
      else if (p === 'bottom') { yaw = 0; pitch = -0.88; }
      else { yaw = 0; pitch = 0; }
    },
    zoomBy(f) { zoom = Math.max(0.65, Math.min(1.9, zoom * f)); },
    resetView() { yaw = 0; pitch = 0; zoom = 1; },
    getView() { return { yaw, pitch, zoom }; },
    renderOnce() { draw(); },
    destroy() {
      cancelAnimationFrame(raf);
      container.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      container.removeEventListener('wheel', onWheel);
      container.innerHTML = '';
    },
  };
}

// ============================================================
// PUBLIC API: mountSpecimen3D
// ============================================================
export function mountSpecimen3D(container, { bookId, specimen, initialView = null, autoSpin = true, preserveDrawingBuffer = false, onStateChange = null } = {}) {
  const preset = getSpecimen3DPreset(bookId, specimen);
  if (!container || !preset) return null;

  const isExo = bookId === 'exoplanets';
  const isVirus = bookId === 'viruses';
  const isBac = bookId === 'bacteria';
  const isMineral = bookId === 'minerals';
  const bacBehavior = isBac ? (preset.behavior || 'divider') : null;
  const isSwimmer = isBac && (bacBehavior === 'swimmer' || bacBehavior === 'corkscrew');
  const isDivider = isVirus || (isBac && bacBehavior === 'divider');
  const maxDivide = isVirus ? 16 : 8;
  const maxGrowth = 12;

  const defaultView = preset.initialView || { yaw: isExo ? 0.0 : -0.22, pitch: isExo ? 0.08 : 0.14, zoom: 1.04 };

  container.innerHTML = '';
  container.classList.toggle('is-interactive', !isExo);
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.setAttribute('aria-label', `${specimen.nameZh || specimen.nameEn} 3D Model`);
  container.appendChild(canvas);

  let gl = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: Boolean(preserveDrawingBuffer),
      powerPreference: 'high-performance',
    });
  } catch {
    gl = null;
  }
  if (!gl) {
    return mountFallbackViewer(container, specimen, initialView || defaultView, autoSpin);
  }

  let prog;
  try {
    prog = compileProgram(gl, isExo ? EXO_VS : MESH_VS, isExo ? EXO_FS : MESH_FS);
  } catch (err) {
    console.warn('3D shader fallback:', err);
    return mountFallbackViewer(container, specimen, initialView || defaultView, autoSpin);
  }
  gl.useProgram(prog);

  const disposables = [];
  const grownDisposables = [];
  let opaqueCount = 0;
  let transCount = 0;
  let vaoOpaque = null;
  let vaoTrans = null;
  let vaoQuad = null;
  let growthSlots = [];

  const makeMeshVao = (data, bucket = disposables) => {
    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 13 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 9 * 4);
    gl.bindVertexArray(null);
    bucket.push({ vao, buf });
    return vao;
  };

  if (isExo) {
    vaoQuad = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vaoQuad);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    disposables.push({ vao: vaoQuad, buf });

    gl.uniform1i(gl.getUniformLocation(prog, 'uType'), preset.type);
    gl.uniform1f(gl.getUniformLocation(prog, 'uSeed'), preset.seed);
    gl.uniform1f(gl.getUniformLocation(prog, 'uTilt'), preset.tilt);
    gl.uniform1f(gl.getUniformLocation(prog, 'uRadius'), preset.r);
    gl.uniform1f(gl.getUniformLocation(prog, 'uEll'), preset.ell || 1.0);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uC1'), preset.c1);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uC2'), preset.c2);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uC3'), preset.c3);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uAtm'), preset.atm);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAtmW'), preset.atmW);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uLight'), preset.light);
    gl.uniform1f(gl.getUniformLocation(prog, 'uClouds'), preset.clouds);
    gl.uniform1f(gl.getUniformLocation(prog, 'uRingIn'), preset.ringInner || 1.32);
    gl.uniform1f(gl.getUniformLocation(prog, 'uRingOut'), preset.ringOuter || 2.58);
  } else {
    const built = isVirus
      ? buildVirusMesh(preset)
      : (isBac ? buildBacteriaMesh(preset) : buildMineralMesh(preset));
    opaqueCount = built.opaque.length / 13;
    transCount = built.translucent.length / 13;
    if (opaqueCount > 0) vaoOpaque = makeMeshVao(built.opaque);
    if (transCount > 0) vaoTrans = makeMeshVao(built.translucent);
    if (isMineral && Array.isArray(built.growthSlots)) growthSlots = built.growthSlots;
    gl.uniform1f(gl.getUniformLocation(prog, 'uSeed'), preset.seed || 1.0);
  }

  const uProj = !isExo ? gl.getUniformLocation(prog, 'uProj') : null;
  const uView = !isExo ? gl.getUniformLocation(prog, 'uView') : null;
  const uModel = !isExo ? gl.getUniformLocation(prog, 'uModel') : null;
  const uAnim = !isExo ? gl.getUniformLocation(prog, 'uAnim') : null;
  const uFX = !isExo ? gl.getUniformLocation(prog, 'uFX') : null;
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uRotInv = isExo ? gl.getUniformLocation(prog, 'uRotInv') : null;
  const uZoom = isExo ? gl.getUniformLocation(prog, 'uZoom') : null;
  const uRes = isExo ? gl.getUniformLocation(prog, 'uRes') : null;

  let yaw = initialView?.yaw ?? defaultView.yaw;
  let pitch = initialView?.pitch ?? defaultView.pitch;
  let zoom = initialView?.zoom ?? defaultView.zoom;
  let velYaw = 0;
  let velPitch = 0;
  let spinning = autoSpin !== false;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let dragDist = 0;
  const startTime = performance.now();
  let lastFrameSec = 0;
  let width = 360;
  let height = 360;
  let rafId = 0;
  let destroyed = false;

  // Interactive simulation state
  const easeOutBack = (x) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  const makeInstance = (pos = [0, 0, 0], scale = 1, birthT = -10, phase = 0) => ({
    pos: [...pos],
    target: [...pos],
    rot: [0, 0, 0],
    spin: [(Math.random() - 0.5) * 0.008, (Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.006],
    scale,
    targetScale: scale,
    birthT,
    phase,
  });

  let instances = [makeInstance([0, 0, 0], 1.0, -10, 0)];
  let grownCrystals = [];
  let swimCount = 0;
  let swimState = null; // { phase: 'dart'|'return', t: 0, dir: [x,y,z], origin: [x,y,z] }
  let hitFlash = 0;
  let shimmerT = 0;

  const animBase = (() => {
    if (isVirus) {
      return {
        mode: 3.0,
        amp: preset.animStyle === 'ribbon' ? 0.036 : 0.022,
        freq: preset.animStyle === 'phage' ? 2.6 : 2.1,
      };
    }
    if (isBac) {
      if (bacBehavior === 'swimmer') return { mode: 1.0, amp: 0.055, freq: 4.2 };
      if (bacBehavior === 'corkscrew') return { mode: 2.0, amp: preset.ribbonWave ? 0.048 : 0.040, freq: 3.2 };
      return { mode: 4.0, amp: 0.025, freq: 2.2 };
    }
    return { mode: 0.0, amp: 0.0, freq: 0.0 };
  })();

  const getInteractionState = () => {
    if (isVirus) {
      const c = instances.length;
      return {
        bookId, mode: 'divide', count: c, maxCount: maxDivide,
        labelZh: `数量 ×${c}`, labelEn: `×${c}`,
        actionZh: c < maxDivide ? '点击分裂' : '震荡脉冲',
        actionEn: c < maxDivide ? 'Divide' : 'Pulse',
        hintZh: '点击分裂繁殖 · 拖拽甩转 · 滚轮缩放',
        hintEn: 'Click to divide · Drag to swirl · Scroll zoom',
        canReset: c > 1,
      };
    }
    if (isSwimmer) {
      return {
        bookId, mode: 'swim', count: swimCount, maxCount: null,
        labelZh: swimCount > 0 ? `游逃 ${swimCount} 次` : '待机游动',
        labelEn: swimCount > 0 ? `Darts ${swimCount}` : 'Idle Swim',
        actionZh: '点击快游',
        actionEn: 'Dart Away',
        hintZh: '点击快速游开 · 猛转甩尾发光 · 滚轮缩放',
        hintEn: 'Click to dart away · Spin fast to whip · Scroll zoom',
        canReset: swimCount > 0,
      };
    }
    if (isBac) {
      const c = instances.length;
      return {
        bookId, mode: 'divide', count: c, maxCount: maxDivide,
        labelZh: `菌数 ×${c}`, labelEn: `×${c}`,
        actionZh: c < maxDivide ? '二分裂' : '荧光脉冲',
        actionEn: c < maxDivide ? 'Split' : 'Pulse',
        hintZh: '点击二分裂 · 拖拽旋转 · 滚轮缩放',
        hintEn: 'Click to split · Drag to orbit · Scroll zoom',
        canReset: c > 1,
      };
    }
    if (isMineral) {
      const n = grownCrystals.length;
      return {
        bookId, mode: 'grow', count: n, maxCount: maxGrowth,
        labelZh: `+${n} / ${maxGrowth} 晶`, labelEn: `+${n} / ${maxGrowth}`,
        actionZh: n < maxGrowth ? '生长新晶' : '棱光闪耀',
        actionEn: n < maxGrowth ? 'Grow Crystal' : 'Shimmer',
        hintZh: '点击生长新矿晶 · 拖拽赏火彩 · 滚轮缩放',
        hintEn: 'Click to grow crystal · Drag for fire · Scroll zoom',
        canReset: n > 0,
      };
    }
    return null;
  };

  const emitState = () => {
    if (onStateChange && !isExo) {
      onStateChange(getInteractionState());
    }
  };

  const assignSwarmTargets = () => {
    const n = instances.length;
    const scaleMap = { 1: 1.0, 2: 0.72, 4: 0.56, 8: 0.44, 16: 0.35 };
    const spreadMap = { 1: 0.0, 2: 0.74, 4: 0.94, 8: 1.08, 16: 1.24 };
    const sc = scaleMap[n] ?? 0.35;
    const sp = spreadMap[n] ?? 1.2;
    const dirs = n === 1 ? [[0, 0, 0]] : (n === 2 ? [[-1, 0.08, 0], [1, -0.08, 0]] : fibSphereDirs(n));
    instances.forEach((inst, i) => {
      inst.target = n === 1 ? [0, 0, 0] : vScale(dirs[i], sp * (0.88 + (i % 3) * 0.11));
      inst.targetScale = sc;
    });
  };

  const clearGrownCrystals = () => {
    while (grownDisposables.length) {
      const d = grownDisposables.pop();
      gl.deleteVertexArray(d.vao);
      gl.deleteBuffer(d.buf);
    }
    grownCrystals = [];
  };

  const triggerInteract = () => {
    if (isExo) return;
    const nowSec = (performance.now() - startTime) * 0.001;
    if (isDivider) {
      if (instances.length < maxDivide) {
        const next = [];
        for (const inst of instances) {
          inst.birthT = nowSec;
          next.push(inst);
          const daughter = makeInstance(
            vAdd(inst.pos, [(Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.16]),
            inst.scale * 0.9,
            nowSec,
            Math.random() * Math.PI * 2,
          );
          next.push(daughter);
        }
        instances = next;
        assignSwarmTargets();
        hitFlash = 0.72;
      } else {
        // Already at cap: energetic radial shockwave bounce + flash
        for (const inst of instances) {
          inst.birthT = nowSec;
          const out = vNorm(vLen(inst.target) > 0.01 ? inst.target : [1, 0, 0]);
          inst.pos = vAdd(inst.pos, vScale(out, 0.28));
        }
        hitFlash = 0.90;
      }
      emitState();
    } else if (isSwimmer) {
      swimCount += 1;
      const angle = Math.random() * Math.PI * 2;
      const dir = vNorm([Math.cos(angle) * 0.92, (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.35]);
      const curPos = instances[0].pos;
      swimState = { phase: 'dart', t: 0, dir, origin: [...curPos] };
      hitFlash = preset.biolum ? 0.95 : 0.65;
      emitState();
    } else if (isMineral) {
      if (grownCrystals.length < maxGrowth && growthSlots.length > 0) {
        const idx = grownCrystals.length;
        const slot = growthSlots[idx % growthSlots.length];
        const geo = buildSingleMineralCrystal(preset, preset.growthHabit, idx);
        const oCnt = geo.opaque.length / 13;
        const tCnt = geo.translucent.length / 13;
        const vO = oCnt > 0 ? makeMeshVao(geo.opaque, grownDisposables) : null;
        const vT = tCnt > 0 ? makeMeshVao(geo.translucent, grownDisposables) : null;
        grownCrystals.push({ slot, vaoOpaque: vO, opaqueCount: oCnt, vaoTrans: vT, transCount: tCnt, bornT: nowSec });
        hitFlash = 0.76;
      } else {
        shimmerT = 1.0;
        hitFlash = 0.95;
      }
      emitState();
    }
  };

  const resetInteraction = () => {
    if (isExo) return;
    instances = [makeInstance([0, 0, 0], 1.0, -10, 0)];
    swimCount = 0;
    swimState = null;
    hitFlash = 0;
    shimmerT = 0;
    if (isMineral) clearGrownCrystals();
    emitState();
  };

  const resize = () => {
    const rect = container.getBoundingClientRect();
    const cssW = Math.max(120, Math.round(rect.width));
    const cssH = Math.max(120, Math.round(rect.height));
    const maxScale = isExo ? Math.min(window.devicePixelRatio || 1, 1.45) : Math.min(window.devicePixelRatio || 1, 2);
    width = Math.min(isExo ? 640 : 1200, Math.round(cssW * maxScale));
    height = Math.min(isExo ? 640 : 1200, Math.round(cssH * maxScale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  };

  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(container);

  const drawMeshPass = (vO, oCnt, vT, tCnt) => {
    if (oCnt > 0 && vO) {
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(vO);
      gl.drawArrays(gl.TRIANGLES, 0, oCnt);
    }
    if (tCnt > 0 && vT) {
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(vT);
      gl.cullFace(gl.FRONT);
      gl.drawArrays(gl.TRIANGLES, 0, tCnt);
      gl.cullFace(gl.BACK);
      gl.drawArrays(gl.TRIANGLES, 0, tCnt);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
    }
  };

  const drawSingle = (tSec) => {
    const dt = Math.min(0.05, Math.max(0.001, tSec - lastFrameSec));
    lastFrameSec = tSec;

    hitFlash = Math.max(0, hitFlash - dt * 2.2);
    shimmerT = Math.max(0, shimmerT - dt * 1.15);

    const spinSpeed = Math.hypot(velYaw, velPitch);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform1f(uTime, tSec);

    if (isExo) {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(uRes, width, height);
      gl.uniform1f(uZoom, zoom);
      gl.uniformMatrix3fv(uRotInv, false, mat3TransposeFromYawPitch(yaw, pitch));
      gl.bindVertexArray(vaoQuad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
      return;
    }

    const aspect = width / Math.max(1, height);
    const proj = mat4Perspective(38 * DEG, aspect, 0.1, 24.0);
    const swarmZoomAdjust = isDivider && instances.length > 1 ? 1.0 + Math.min(0.68, Math.log2(instances.length) * 0.17) : 1.0;
    const view = mat4ModelView(yaw, pitch, (3.08 * swarmZoomAdjust) / Math.max(0.65, zoom));
    gl.uniformMatrix4fv(uProj, false, proj);
    gl.uniformMatrix4fv(uView, false, view);
    gl.enable(gl.DEPTH_TEST);

    // Update interactive swim dart physics
    let swimFreqBoost = 1.0;
    if (isSwimmer && swimState) {
      swimState.t += dt;
      swimFreqBoost = 3.8;
      const inst = instances[0];
      if (swimState.phase === 'dart') {
        const u = Math.min(1, swimState.t / 0.62);
        const ease = u * u * (2.2 - 1.2 * u);
        inst.pos = vAdd(swimState.origin, vScale(swimState.dir, ease * 3.8));
        inst.rot[2] = Math.atan2(swimState.dir[1], Math.abs(swimState.dir[0]) + 0.25) * 0.55;
        if (u >= 1) {
          swimState = { phase: 'return', t: 0, dir: swimState.dir, origin: vScale(swimState.dir, -3.2) };
          inst.pos = [...swimState.origin];
        }
      } else {
        const u = Math.min(1, swimState.t / 0.78);
        const ease = 1 - Math.pow(1 - u, 3);
        inst.pos = vLerp(swimState.origin, [0, 0, 0], ease);
        inst.rot[2] *= (1 - ease * 0.15);
        if (u >= 1) {
          inst.pos = [0, 0, 0];
          inst.rot[2] = 0;
          swimState = null;
        }
      }
    }

    const spinSwirl = spinSpeed > 0.035 ? Math.min(0.65, (spinSpeed - 0.035) * 7.5) : 0;
    const pulseBase = (isSwimmer && preset.biolum) ? (0.28 + 0.35 * Math.sin(tSec * 4.0) + spinSwirl * 0.9) : (spinSwirl * 0.55 + (shimmerT > 0 ? Math.sin(tSec * 18.0) * 0.5 + 0.5 : 0) * shimmerT);

    // Draw main instance(s)
    const count = instances.length;
    for (let i = 0; i < count; i++) {
      const inst = instances[i];
      if (!isSwimmer) {
        const k = Math.min(1, dt * 6.0);
        inst.pos[0] += (inst.target[0] * (1 + spinSwirl * 0.7) - inst.pos[0]) * k;
        inst.pos[1] += (inst.target[1] * (1 + spinSwirl * 0.7) - inst.pos[1]) * k;
        inst.pos[2] += (inst.target[2] * (1 + spinSwirl * 0.7) - inst.pos[2]) * k;
        inst.scale += (inst.targetScale - inst.scale) * k;
      }

      let popScale = 1.0;
      const age = tSec - inst.birthT;
      if (age >= 0 && age < 0.42) {
        const u = age / 0.42;
        popScale = 1.0 + Math.sin(u * Math.PI * 2.5) * (1 - u) * 0.24;
      }
      const bobY = isMineral ? 0 : Math.sin(tSec * 1.65 + inst.phase + i) * (isDivider && count > 1 ? 0.055 : 0.025);
      const drawPos = [inst.pos[0], inst.pos[1] + bobY, inst.pos[2]];
      const rx = isMineral ? 0 : (inst.rot[0] + Math.sin(tSec * 0.7 + i) * 0.03);
      const ry = isMineral ? 0 : (inst.rot[1] + (count > 1 ? tSec * inst.spin[1] * 28 : 0));
      const rz = isMineral ? 0 : inst.rot[2];

      const model = mat4TRS(drawPos, ry, rx, rz, inst.scale * popScale);
      gl.uniformMatrix4fv(uModel, false, model);
      gl.uniform4f(uAnim, animBase.mode, animBase.amp, animBase.freq * (swimFreqBoost + spinSwirl * 3.0), inst.phase);
      const instFlash = Math.max(hitFlash * (age < 0.5 ? 1.0 : 0.45), isMineral && shimmerT > 0 ? shimmerT * 0.45 : 0);
      gl.uniform4f(uFX, pulseBase, instFlash, spinSpeed, 0);
      drawMeshPass(vaoOpaque, opaqueCount, vaoTrans, transCount);
    }

    // Draw dynamically grown mineral crystals
    if (isMineral && grownCrystals.length > 0) {
      gl.uniform4f(uAnim, 0, 0, 0, 0);
      for (const gc of grownCrystals) {
        const u = Math.min(1, Math.max(0.02, (tSec - gc.bornT) / 0.48));
        const gScale = Math.max(0.02, easeOutBack(u)) * gc.slot.baseScale;
        const axes = basisFromY(gc.slot.dir);
        const model = mat4FromBasis(gc.slot.pos, axes, gScale);
        const birthGlow = u < 1 ? (1 - u) * 0.85 : 0;
        gl.uniformMatrix4fv(uModel, false, model);
        gl.uniform4f(uFX, pulseBase, Math.max(birthGlow, shimmerT * 0.65), spinSpeed, 0);
        drawMeshPass(gc.vaoOpaque, gc.opaqueCount, gc.vaoTrans, gc.transCount);
      }
    }

    gl.bindVertexArray(null);
  };

  const renderFrame = (now) => {
    if (destroyed) return;
    if (!dragging) {
      yaw += velYaw;
      pitch += velPitch;
      velYaw *= 0.90;
      velPitch *= 0.90;
      if (Math.abs(velYaw) < 0.0001) velYaw = 0;
      if (Math.abs(velPitch) < 0.0001) velPitch = 0;
      if (spinning && velYaw === 0) yaw += isExo ? 0.0042 : (isMineral ? 0.0048 : 0.0062);
    }
    pitch = Math.max(-1.38, Math.min(1.38, pitch));
    drawSingle((now - startTime) * 0.001);
    rafId = requestAnimationFrame(renderFrame);
  };

  const onPointerDown = (e) => {
    dragging = true;
    dragDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    velYaw = 0;
    velPitch = 0;
    container.classList.add('dragging');
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    dragDist += Math.hypot(dx, dy);
    lastX = e.clientX;
    lastY = e.clientY;
    const sens = 0.0085;
    yaw += dx * sens;
    pitch = Math.max(-1.38, Math.min(1.38, pitch + dy * sens));
    velYaw = dx * sens * 0.65;
    velPitch = dy * sens * 0.65;
  };
  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    container.classList.remove('dragging');
    canvas.releasePointerCapture?.(e.pointerId);
    if (!isExo && dragDist < 7) {
      triggerInteract();
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.65, Math.min(2.0, zoom + (e.deltaY < 0 ? 0.12 : -0.12)));
  };
  const onDblClick = () => {
    if (!isExo) return; // never intercept rapid clicks on interactive specimens
    yaw = defaultView.yaw;
    pitch = defaultView.pitch;
    zoom = defaultView.zoom;
    velYaw = 0;
    velPitch = 0;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);

  emitState();
  rafId = requestAnimationFrame(renderFrame);

  return {
    setAutoSpin(next) { spinning = Boolean(next); },
    setPresetView(p) {
      spinning = false;
      velYaw = 0;
      velPitch = 0;
      zoom = defaultView.zoom;
      if (p === 'side') {
        yaw = Math.PI / 2;
        pitch = 0.08;
      } else if (p === 'top') {
        yaw = 0.15;
        pitch = 1.12;
      } else if (p === 'bottom') {
        yaw = -0.15;
        pitch = -0.96;
      } else {
        yaw = defaultView.yaw;
        pitch = defaultView.pitch;
      }
    },
    zoomBy(factor) {
      zoom = Math.max(0.55, Math.min(2.1, zoom * factor));
    },
    triggerInteract,
    resetInteraction,
    getInteractionState,
    resetView() {
      yaw = defaultView.yaw;
      pitch = defaultView.pitch;
      zoom = defaultView.zoom;
      velYaw = 0;
      velPitch = 0;
      resetInteraction();
    },
    getView() { return { yaw, pitch, zoom }; },
    renderOnce() { drawSingle((performance.now() - startTime) * 0.001); },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
      clearGrownCrystals();
      for (const d of disposables) {
        gl.deleteVertexArray(d.vao);
        gl.deleteBuffer(d.buf);
      }
      gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      container.innerHTML = '';
    },
  };
}
