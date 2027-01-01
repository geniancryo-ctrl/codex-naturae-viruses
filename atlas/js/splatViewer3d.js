// Photorealistic 3D Gaussian Splatting (3DGS) specimen viewer powered by Three.js + Spark 2.5.0
// Implements the exact same controller contract as viewer3d.js mountSpecimen3D()
// Enhanced with WaytoAGI-inspired 2D-poster crossfade, LRU byte cache, hover prefetch & full-79 behaviors.
import * as THREE from 'three';
import { SparkRenderer, SplatMesh, PackedSplats, SplatFileType } from '@sparkjsdev/spark';

// ---- Bounded LRU Byte Cache & Concurrency-Capped Hover Prefetch ----
const MAX_SPZ_CACHE = 10;
const MAX_BG_PREFETCH = 2;
const spzCache = new Map();       // url -> Uint8Array
const inflightFetches = new Map(); // url -> Promise<Uint8Array>
let bgPrefetchActive = 0;

function touchCache(url, bytes) {
  if (spzCache.has(url)) spzCache.delete(url);
  spzCache.set(url, bytes);
  while (spzCache.size > MAX_SPZ_CACHE) {
    const oldest = spzCache.keys().next().value;
    spzCache.delete(oldest);
  }
}

async function fetchSpzBytes(url) {
  if (spzCache.has(url)) {
    const hit = spzCache.get(url);
    touchCache(url, hit);
    return hit;
  }
  if (inflightFetches.has(url)) {
    return inflightFetches.get(url);
  }
  const p = fetch(url, { priority: 'high' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
      return res.arrayBuffer();
    })
    .then((buf) => {
      const bytes = new Uint8Array(buf);
      touchCache(url, bytes);
      return bytes;
    })
    .finally(() => {
      inflightFetches.delete(url);
    });
  inflightFetches.set(url, p);
  return p;
}

export function prefetchSplatBytes(url) {
  if (!url || spzCache.has(url) || inflightFetches.has(url)) return;
  if (navigator.connection?.saveData) return;
  if (bgPrefetchActive >= MAX_BG_PREFETCH) return;
  bgPrefetchActive += 1;
  fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => {
      if (buf && !spzCache.has(url)) touchCache(url, new Uint8Array(buf));
    })
    .catch(() => {})
    .finally(() => {
      bgPrefetchActive = Math.max(0, bgPrefetchActive - 1);
    });
}

// ---- Math & Animation Helpers ----
function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function makeFibonacciOffsets(count) {
  if (count <= 1) return [[0, 0, 0]];
  if (count === 2) return [[-0.44, 0.04, 0], [0.44, -0.04, 0]];
  if (count === 4) {
    return [
      [-0.44, 0.34, 0.08],
      [0.44, 0.34, -0.08],
      [-0.42, -0.34, -0.08],
      [0.42, -0.34, 0.08],
    ];
  }
  const radius = count <= 8 ? 0.86 : 1.08;
  const phi = Math.PI * (3 - Math.sqrt(5));
  const out = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = phi * i;
    out.push([
      Math.cos(theta) * r * radius,
      y * radius * 0.78,
      Math.sin(theta) * r * radius,
    ]);
  }
  return out;
}

const DEFAULT_CRYSTAL_SLOTS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + (i % 2 ? 0.22 : -0.14);
  const ring = i < 6 ? 0.28 : 0.38;
  const y = i < 6 ? -0.10 - (i % 3) * 0.04 : -0.20 - (i % 2) * 0.05;
  return {
    pos: [Number((Math.cos(a) * ring).toFixed(3)), Number(y.toFixed(3)), Number((Math.sin(a) * ring * 0.85).toFixed(3))],
    dir: [Number((Math.cos(a) * 0.45).toFixed(3)), 0.82, Number((Math.sin(a) * 0.42).toFixed(3))],
    r: Number((0.032 + (i % 3) * 0.005).toFixed(3)),
    h: Number((0.16 + (i % 4) * 0.022).toFixed(3)),
  };
});

function buildStudioEnvMap(renderer, tintHex = 0x7ef2c4) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1416);

  const mkPanel = (w, h, color, intensity, pos, target) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...target);
    envScene.add(mesh);
  };
  mkPanel(6, 4, 0xf2faff, 4.2, [4, 5, 5], [0, 0, 0]);
  mkPanel(5, 5, tintHex, 2.8, [-5, 2, 4], [0, 0, 0]);
  mkPanel(6, 3, 0xd8f0ff, 2.4, [0, 6, -4], [0, 0, 0]);
  mkPanel(4, 3, 0xffe8b0, 1.8, [3, -3, 3], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  pmrem.dispose();
  return rt;
}

// Supports all 15 mineral crystal habits declared in MINERAL_3D
function buildMineralCrystalGeometry(habit, r, h) {
  const parts = [];
  if (habit === 'cube') {
    const sz = r * 2.15;
    const g = new THREE.BoxGeometry(sz, sz, sz);
    g.translate(0, sz * 0.45, 0);
    parts.push(g);
  } else if (habit === 'octa' || habit === 'diamond') {
    const g = new THREE.OctahedronGeometry(r * 1.65, 0);
    g.scale(1, 1.18, 1);
    g.translate(0, r * 1.45, 0);
    parts.push(g);
  } else if (habit === 'rhomb') {
    const g = new THREE.BoxGeometry(r * 1.9, r * 1.7, r * 1.9);
    g.rotateX(0.32);
    g.rotateZ(0.28);
    g.translate(0, r * 1.25, 0);
    parts.push(g);
  } else if (habit === 'blade' || habit === 'sword') {
    const w = habit === 'sword' ? r * 0.85 : r * 1.3;
    const t = r * 0.36;
    const bh = h * (habit === 'sword' ? 1.25 : 1.0);
    const shaft = new THREE.BoxGeometry(w, bh, t);
    shaft.translate(0, bh * 0.5, 0);
    const tip = new THREE.ConeGeometry(Math.max(w, t) * 0.55, r * 1.5, 4);
    tip.scale(w / Math.max(w, t), 1, t / Math.max(w, t));
    tip.rotateY(Math.PI / 4);
    tip.translate(0, bh + r * 0.72, 0);
    parts.push(shaft, tip);
  } else if (habit === 'plate' || habit === 'iridSlab') {
    const g = new THREE.BoxGeometry(r * 2.6, r * 0.55, r * 2.2);
    g.translate(0, r * 0.32, 0);
    parts.push(g);
  } else if (habit === 'dome' || habit === 'opalGem') {
    const g = new THREE.SphereGeometry(r * 1.55, 16, 12);
    g.scale(1.12, 0.88, 1.05);
    g.translate(0, r * 0.9, 0);
    parts.push(g);
  } else if (habit === 'goldLeaf') {
    const s1 = new THREE.BoxGeometry(r * 0.55, h * 0.95, r * 0.22);
    s1.translate(0, h * 0.45, 0);
    const s2 = new THREE.BoxGeometry(r * 0.42, h * 0.55, r * 0.20);
    s2.rotateZ(0.62);
    s2.translate(r * 0.42, h * 0.68, 0);
    const s3 = new THREE.BoxGeometry(r * 0.40, h * 0.48, r * 0.20);
    s3.rotateZ(-0.58);
    s3.translate(-r * 0.38, h * 0.56, 0);
    parts.push(s1, s2, s3);
  } else if (habit === 'point') {
    const shaft = new THREE.CylinderGeometry(r * 0.95, r * 1.02, h * 0.85, 6, 1, false);
    shaft.translate(0, h * 0.425, 0);
    const cap = new THREE.ConeGeometry(r * 0.95, r * 2.1, 6, 1, false);
    cap.translate(0, h * 0.85 + r * 1.05, 0);
    parts.push(shaft, cap);
  } else if (habit === 'barrel') {
    const shaft = new THREE.CylinderGeometry(r * 0.88, r * 0.96, h * 0.86, 6, 1, false);
    shaft.translate(0, h * 0.43, 0);
    const cap = new THREE.CylinderGeometry(r * 0.66, r * 0.88, r * 0.42, 6, 1, false);
    cap.translate(0, h * 0.86 + r * 0.21, 0);
    parts.push(shaft, cap);
  } else if (habit === 'tourmalinePrism') {
    const shaft = new THREE.CylinderGeometry(r * 0.94, r * 0.98, h, 3, 1, false);
    shaft.translate(0, h * 0.5, 0);
    const cap = new THREE.CylinderGeometry(r * 0.72, r * 0.94, r * 0.32, 3, 1, false);
    cap.translate(0, h + r * 0.16, 0);
    parts.push(shaft, cap);
  } else {
    // Default hexPrism (Emerald, Aquamarine, Ruby, etc.)
    const shaft = new THREE.CylinderGeometry(r * 0.96, r, h, 6, 1, false);
    shaft.translate(0, h * 0.5, 0);
    const cap = new THREE.CylinderGeometry(r * 0.68, r * 0.96, r * 0.34, 6, 1, false);
    cap.translate(0, h + r * 0.17, 0);
    parts.push(shaft, cap);
  }
  return parts;
}

export function mountSplatSpecimen3D(container, {
  bookId,
  specimen,
  splatConfig,
  initialView = null,
  autoSpin = true,
  onStateChange = null,
}) {
  const cfg = splatConfig;
  const mode = cfg.mode || 'divide';
  const isBacDivider = mode === 'divide' && bookId === 'bacteria';
  const maxCount = cfg.maxCount || (isBacDivider ? 8 : mode === 'divide' ? 16 : 12);
  const animStyle = cfg.animStyle || 'pulse';
  const bacBehavior = cfg.behavior || 'swimmer';

  container.innerHTML = '';
  container.classList.add('is-interactive');

  // WaytoAGI-style seamless 2D poster crossfade placeholder (keeps .viewer3d-loading selector!)
  const loaderEl = document.createElement('div');
  loaderEl.className = 'viewer3d-loading viewer3d-poster-wrap';
  const posterSrc = specimen?.image || '';
  loaderEl.innerHTML = `
    ${posterSrc ? `<img class="viewer3d-poster" src="${posterSrc}" alt="" draggable="false" />` : ''}
    <div class="viewer3d-loading-chip">
      <div class="viewer3d-spinner"></div>
      <span>正在加载 3DGS 实景…</span>
    </div>
  `;
  container.appendChild(loaderEl);

  const w = Math.max(240, container.clientWidth || 420);
  const h = Math.max(240, container.clientHeight || 360);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
  } catch (err) {
    loaderEl.innerHTML = '<div class="viewer3d-loading-chip"><span>当前浏览器不支持 WebGL2 3DGS 渲染</span></div>';
    return {
      destroy() { container.innerHTML = ''; },
      setAutoSpin() {},
      setPresetView() {},
      zoomBy() {},
      resetView() {},
      getView() { return null; },
      triggerInteract() {},
      resetInteraction() {},
      getInteractionState() { return null; },
    };
  }

  const gl = renderer.getContext();
  const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
  const glRendererName = dbgExt
    ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '')
    : String(gl.getParameter(gl.RENDERER) || '');
  const isSoftwareGL = /swiftshader|llvmpipe|software|subzero|mesa/i.test(glRendererName);

  renderer.setPixelRatio(isSoftwareGL ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.01, 100);

  const spark = new SparkRenderer({
    renderer,
    onDirty: () => {
      if (!disposed && !(isSoftwareGL && updating)) needsRender = true;
    },
  });
  if (isSoftwareGL) {
    spark.autoUpdate = false;
    spark.minSortIntervalMs = 0;
  } else {
    spark.minSortIntervalMs = 30;
  }
  scene.add(spark);

  // World root stays stationary during orbit so Spark avoids unnecessary re-accumulation
  const orbitRoot = new THREE.Group();
  scene.add(orbitRoot);

  // Optional studio lighting + PMREM environment for grown mineral physical crystals
  let envRT = null;
  let crystalMat = null;
  let crystalGeos = [];
  const grownCrystals = [];
  const mineralHabit = cfg.growthHabit || 'hexPrism';
  const mineralSlots = cfg.crystalSlots || DEFAULT_CRYSTAL_SLOTS;
  const baseCrystalColor = new THREE.Color(cfg.crystalColor ?? 0x045d36);
  const baseEmissive = baseCrystalColor.clone().multiplyScalar(0.26);

  if (mode === 'grow') {
    const isMetallic = mineralHabit === 'cube' && (cfg.metallic || specimen?.id === 'm11' || specimen?.id === 'm23')
      || mineralHabit === 'goldLeaf' || mineralHabit === 'sword';
    envRT = buildStudioEnvMap(renderer, cfg.crystalColor ?? 0x7ef2c4);
    scene.environment = envRT.texture;

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.5, 4.0, 3.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(cfg.crystalColor ?? 0x88ffcf, 1.4);
    rim.position.set(-3.0, 1.5, -2.5);
    scene.add(rim);

    const fill = new THREE.HemisphereLight(0xf0fff8, 0x16221f, 0.9);
    scene.add(fill);

    crystalMat = new THREE.MeshPhysicalMaterial({
      color: baseCrystalColor,
      emissive: baseEmissive,
      emissiveIntensity: 0.14,
      roughness: isMetallic ? 0.18 : 0.12,
      metalness: isMetallic ? 0.88 : 0.10,
      transparent: !isMetallic,
      opacity: isMetallic ? 1.0 : 0.78,
      ior: 1.58,
      reflectivity: 0.85,
      clearcoat: isMetallic ? 0.4 : 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
      flatShading: true,
    });
  }

  // Camera & orbit state
  const initYaw = initialView?.yaw ?? cfg.initYaw ?? 0;
  const initPitch = initialView?.pitch ?? cfg.initPitch ?? 0.1;
  const initZoom = initialView?.zoom ?? cfg.initZoom ?? 1.0;

  let yaw = initYaw;
  let pitch = initPitch;
  let zoom = initZoom;
  let targetYaw = initYaw;
  let targetPitch = initPitch;
  let targetZoom = initZoom;
  let spinEnabled = !!autoSpin;
  let spinVel = 0;

  // Interactive state
  let ready = false;
  let disposed = false;
  let rafId = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let paintedFrames = 0;
  let needsRender = true;
  let updating = false;

  let packed = null;
  let swarmPacked = null;
  let heroVirusNode = null;
  let renderSeq = 0;
  let baseUnit = null;
  const virusInstances = [];
  const virusPool = [];
  let bacPivot = null;
  let bacInner = null;
  let swimCount = 0;
  let swimState = null;
  let growCount = 0;
  let flashEnergy = 0;
  let pulseBoost = 0;

  function ensureSwarmPacked() {
    if (swarmPacked || !packed) return swarmPacked;
    swarmPacked = new PackedSplats({ maxSplats: 36000 });
    const tmpScale = new THREE.Vector3();
    const stride = Math.max(1, Math.ceil((packed.numSplats || 262144) / 32768));
    const scaleBoost = Math.min(1.40, Math.pow(stride, 0.165));
    packed.forEachSplat((index, center, scales, quaternion, opacity, color) => {
      if (index % stride === 0) {
        tmpScale.copy(scales).multiplyScalar(scaleBoost);
        swarmPacked.pushSplat(center, tmpScale, quaternion, opacity, color);
      }
    });
    return swarmPacked;
  }

  function makeNormalizedSplatNode(sourcePacked = packed) {
    const pivot = new THREE.Group();
    const inner = new THREE.Group();
    const splat = new SplatMesh({ packedSplats: sourcePacked });
    splat.rotation.y = cfg.rotY ?? (Math.PI / 2);
    inner.rotation.x = cfg.rootRotX ?? Math.PI;
    inner.add(splat);
    if (baseUnit) {
      inner.position.set(
        -baseUnit.cx * baseUnit.s,
        -baseUnit.cy * baseUnit.s,
        -baseUnit.cz * baseUnit.s
      );
      inner.scale.setScalar(baseUnit.s);
    }
    const tiltWrap = new THREE.Group();
    if (cfg.tiltZ) tiltWrap.rotation.z = cfg.tiltZ;
    tiltWrap.add(inner);
    pivot.add(tiltWrap);
    return { pivot, inner, splat };
  }

  function getInteractionState() {
    if (mode === 'divide') {
      const count = Math.max(1, virusInstances.length);
      if (isBacDivider) {
        return {
          bookId, mode: 'divide', count, maxCount,
          labelZh: `菌数 ×${count}`,
          labelEn: `Cells ×${count}`,
          actionZh: count >= maxCount ? `已满 ×${maxCount}` : '二分裂',
          actionEn: count >= maxCount ? `Max ×${maxCount}` : 'Divide',
          hintZh: '3DGS 实景 · 点击细菌二分裂 · 拖拽旋转',
          hintEn: '3DGS · Click to divide · Drag to orbit',
          canReset: count > 1,
        };
      }
      return {
        bookId, mode: 'divide', count, maxCount,
        labelZh: `数量 ×${count}`,
        labelEn: `Count ×${count}`,
        actionZh: count >= maxCount ? `已满 ×${maxCount}` : '点击分裂',
        actionEn: count >= maxCount ? `Max ×${maxCount}` : 'Divide',
        hintZh: '3DGS 实景 · 点击分裂繁殖 · 拖拽旋转',
        hintEn: '3DGS · Click to divide · Drag to orbit',
        canReset: count > 1,
      };
    }
    if (mode === 'swim') {
      return {
        bookId, mode: 'swim', count: swimCount, maxCount: null,
        labelZh: swimCount > 0 ? `游逃 ${swimCount} 次` : '待机游动',
        labelEn: swimCount > 0 ? `Darts ${swimCount}` : 'Idle Swim',
        actionZh: '点击快游',
        actionEn: 'Swim Dart',
        hintZh: bacBehavior === 'corkscrew'
          ? '3DGS 实景 · 螺旋推进游逃 · 拖拽旋转'
          : '3DGS 实景 · 点击快速游开 · 拖拽旋转',
        hintEn: '3DGS · Click to dart away · Drag to orbit',
        canReset: swimCount > 0,
      };
    }
    return {
      bookId, mode: 'grow', count: growCount, maxCount,
      labelZh: `+${growCount} / ${maxCount} 晶`,
      labelEn: `+${growCount} / ${maxCount}`,
      actionZh: growCount >= maxCount ? '晶簇已满' : '生长新晶',
      actionEn: growCount >= maxCount ? 'Full' : 'Grow Crystal',
      hintZh: '3DGS 母岩 + 透光新晶 · 点击生长 · 拖拽旋转',
      hintEn: '3DGS + PBR Crystal · Click to grow · Orbit',
      canReset: growCount > 0,
    };
  }

  function emitState() {
    onStateChange?.(getInteractionState());
  }

  function syncVirusTargets() {
    const offsets = makeFibonacciOffsets(virusInstances.length);
    for (let i = 0; i < virusInstances.length; i++) {
      virusInstances[i].targetPos.set(...offsets[i]);
    }
  }

  function addVirusCopy() {
    const node = virusPool.length ? virusPool.pop() : makeNormalizedSplatNode(ensureSwarmPacked());
    node.pivot.visible = true;
    orbitRoot.add(node.pivot);
    const inst = {
      ...node,
      targetPos: new THREE.Vector3(0, 0, 0),
      curPos: new THREE.Vector3(0, 0, 0),
      scaleAge: 0,
      phase: virusInstances.length * 1.37,
    };
    virusInstances.push(inst);
    needsRender = true;
    return inst;
  }

  function spawnMineralCrystal(slotIdx) {
    const slot = mineralSlots[slotIdx % mineralSlots.length];
    const group = new THREE.Group();
    const parts = buildMineralCrystalGeometry(mineralHabit, slot.r * 1.18, slot.h * 0.96);
    for (const geo of parts) {
      crystalGeos.push(geo);
      group.add(new THREE.Mesh(geo, crystalMat));
    }
    group.position.set(...slot.pos);
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3(...slot.dir).normalize();
    group.quaternion.setFromUnitVectors(up, dir);
    group.rotateY(slotIdx * 0.72);
    group.scale.setScalar(0.001);
    orbitRoot.add(group);
    grownCrystals.push({ group, age: 0 });
  }

  function triggerInteract() {
    if (!ready || disposed) return;
    needsRender = true;
    container.dataset.splatSettled = '0';
    if (mode === 'divide') {
      const cur = virusInstances.length;
      if (cur >= maxCount) {
        pulseBoost = 1.0;
        flashEnergy = 0.8;
        emitState();
        return;
      }
      const nextCount = Math.min(maxCount, cur * 2);
      const parents = virusInstances.map((v) => v.curPos.clone());
      if (cur === 1 && heroVirusNode) {
        heroVirusNode.pivot.visible = false;
        orbitRoot.remove(heroVirusNode.pivot);
        virusInstances.length = 0;
        for (let k = 0; k < nextCount; k++) {
          const inst = addVirusCopy();
          inst.curPos.set(0, 0, 0);
          inst.pivot.position.set(0, 0, 0);
        }
      } else {
        while (virusInstances.length < nextCount) {
          const parentPos = parents[virusInstances.length % parents.length];
          const inst = addVirusCopy();
          inst.curPos.copy(parentPos);
          inst.pivot.position.copy(parentPos);
        }
      }
      syncVirusTargets();
      needsRender = true;
      pulseBoost = 0.85;
      if (nextCount >= maxCount) flashEnergy = 1.0;
      emitState();
      return;
    }

    if (mode === 'swim') {
      swimCount += 1;
      const angle = (Math.random() - 0.5) * 0.9;
      const dirX = Math.random() > 0.35 ? 1 : -1;
      const dir = new THREE.Vector3(
        dirX * Math.cos(angle),
        Math.sin(angle) * 0.42,
        (Math.random() - 0.5) * 0.25
      ).normalize();
      swimState = {
        phase: 'dart',
        t: 0,
        dir,
        origin: bacPivot ? bacPivot.position.clone() : new THREE.Vector3(),
      };
      emitState();
      return;
    }

    if (mode === 'grow') {
      if (growCount >= maxCount) {
        flashEnergy = 0.9;
        emitState();
        return;
      }
      spawnMineralCrystal(growCount);
      growCount += 1;
      if (growCount >= maxCount) flashEnergy = 1.0;
      emitState();
    }
  }

  function resetInteraction() {
    if (disposed) return;
    needsRender = true;
    container.dataset.splatSettled = '0';
    if (mode === 'divide') {
      while (virusInstances.length) {
        const removed = virusInstances.pop();
        removed.pivot.visible = false;
        orbitRoot.remove(removed.pivot);
        if (removed.splat !== heroVirusNode?.splat) {
          virusPool.push({ pivot: removed.pivot, inner: removed.inner, splat: removed.splat });
        }
      }
      if (heroVirusNode) {
        heroVirusNode.pivot.visible = true;
        heroVirusNode.pivot.position.set(0, 0, 0);
        heroVirusNode.pivot.scale.setScalar(1);
        heroVirusNode.pivot.rotation.set(0, 0, 0);
        orbitRoot.add(heroVirusNode.pivot);
        virusInstances.push({
          ...heroVirusNode,
          targetPos: new THREE.Vector3(0, 0, 0),
          curPos: new THREE.Vector3(0, 0, 0),
          scaleAge: 1,
          phase: 0,
        });
      }
      pulseBoost = 0;
      flashEnergy = 0;
    } else if (mode === 'swim') {
      swimCount = 0;
      swimState = null;
      if (bacPivot) {
        bacPivot.position.set(0, 0, 0);
        bacPivot.rotation.set(0, 0, 0);
      }
    } else if (mode === 'grow') {
      while (grownCrystals.length) {
        const item = grownCrystals.pop();
        orbitRoot.remove(item.group);
      }
      while (crystalGeos.length) {
        crystalGeos.pop().dispose();
      }
      growCount = 0;
      flashEnergy = 0;
    }
    emitState();
  }

  function resetView() {
    targetYaw = cfg.initYaw ?? 0;
    targetPitch = cfg.initPitch ?? 0.1;
    targetZoom = cfg.initZoom ?? 1.0;
    needsRender = true;
    resetInteraction();
  }

  // Load SPZ asynchronously via LRU byte cache (with url fallback)
  (async () => {
    try {
      try {
        const bytes = await fetchSpzBytes(cfg.url);
        if (disposed) return;
        packed = new PackedSplats({ fileBytes: bytes.slice(), fileType: SplatFileType.SPZ });
      } catch {
        if (disposed) return;
        packed = new PackedSplats({ url: cfg.url });
      }
      await packed.initialized;
      if (disposed) {
        packed.dispose?.();
        return;
      }

      const first = makeNormalizedSplatNode(packed);
      await first.splat.initialized;
      if (disposed) {
        first.splat.dispose?.();
        return;
      }

      orbitRoot.add(first.pivot);
      const savedRot = orbitRoot.rotation.clone();
      orbitRoot.rotation.set(0, 0, 0);
      orbitRoot.updateMatrixWorld(true);
      let box = new THREE.Box3();
      if (typeof first.splat.getBoundingBox === 'function') {
        box = first.splat.getBoundingBox(true).clone();
        box.applyMatrix4(first.splat.matrixWorld);
      } else {
        box.setFromObject(first.inner);
      }
      orbitRoot.rotation.copy(savedRot);
      orbitRoot.updateMatrixWorld(true);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      baseUnit = { cx: center.x, cy: center.y, cz: center.z, s: 1.0 / maxDim };

      first.inner.position.set(
        -baseUnit.cx * baseUnit.s,
        -baseUnit.cy * baseUnit.s,
        -baseUnit.cz * baseUnit.s
      );
      first.inner.scale.setScalar(baseUnit.s);

      if (mode === 'divide') {
        heroVirusNode = first;
        virusInstances.push({
          ...heroVirusNode,
          targetPos: new THREE.Vector3(0, 0, 0),
          curPos: new THREE.Vector3(0, 0, 0),
          scaleAge: 1,
          phase: 0,
        });
      } else if (mode === 'swim') {
        bacPivot = first.pivot;
        bacInner = first.inner;
      }

      ready = true;
      emitState();
    } catch (err) {
      console.error('3DGS load error:', err);
      if (!disposed) {
        const chip = loaderEl.querySelector('.viewer3d-loading-chip');
        if (chip) chip.innerHTML = '<span>3DGS 模型加载失败，可切换至原图图鉴</span>';
      }
    }
  })();

  // Pointer & wheel interaction
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let dragDist = 0;
  const dom = renderer.domElement;

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist = 0;
    container.classList.add('dragging');
    dom.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist += Math.hypot(dx, dy);
    targetYaw -= dx * 0.01;
    targetPitch = Math.max(-1.25, Math.min(1.25, targetPitch + dy * 0.01));
    spinVel = Math.min(2.5, Math.abs(dx) * 0.06);
    needsRender = true;
  };
  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    container.classList.remove('dragging');
    dom.releasePointerCapture?.(e.pointerId);
    if (dragDist < 7) {
      triggerInteract();
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    targetZoom = Math.max(0.55, Math.min(2.15, targetZoom * (e.deltaY > 0 ? 0.91 : 1.1)));
    needsRender = true;
  };
  const onDblClick = () => {
    resetView();
  };

  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('dblclick', onDblClick);

  let curW = w;
  let curH = h;
  const resizeObs = new ResizeObserver(() => {
    if (disposed) return;
    const nw = Math.max(200, container.clientWidth);
    const nh = Math.max(200, container.clientHeight);
    if (nw === curW && nh === curH) return;
    curW = nw;
    curH = nh;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
    needsRender = true;
  });
  resizeObs.observe(container);

  function updateCameraPose() {
    const n = mode === 'divide' ? virusInstances.length : 1;
    const countPull = n <= 1 ? 1.0 : n <= 2 ? 1.18 : n <= 4 ? 1.34 : n <= 8 ? 1.66 : 1.92;
    const camDist = ((cfg.camDist || 1.85) * countPull) / zoom;
    camera.position.set(
      camDist * Math.cos(pitch) * Math.sin(yaw),
      camDist * Math.sin(pitch),
      camDist * Math.cos(pitch) * Math.cos(yaw)
    );
    camera.lookAt(0, 0, 0);
  }

  function hidePoster() {
    if (loaderEl.parentNode && !loaderEl.classList.contains('is-hidden')) {
      loaderEl.classList.add('is-hidden');
      setTimeout(() => loaderEl.remove(), 300);
    }
  }

  let readyAt = 0;
  let timerId = 0;
  function scheduleNext(delayMs = 0) {
    if (disposed) return;
    if (delayMs > 0) {
      timerId = setTimeout(() => {
        timerId = 0;
        if (!disposed) rafId = requestAnimationFrame(frame);
      }, delayMs);
    } else {
      rafId = requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    if (disposed) return;

    if (!ready) {
      lastNow = now;
      scheduleNext(50);
      return;
    }
    if (!readyAt) readyAt = now;

    // ---- Software WebGL path (SwiftShader / CPU rasterizers): strictly serialize spark.update() ----
    if (isSoftwareGL) {
      if (updating) {
        lastNow = now;
        scheduleNext(80);
        return;
      }

      const camMoving = Math.abs(targetYaw - yaw) > 0.002
        || Math.abs(targetPitch - pitch) > 0.002
        || Math.abs(targetZoom - zoom) > 0.002;
      const virusMoving = mode === 'divide' && virusInstances.some((v) => v.scaleAge < 1 || v.curPos.distanceTo(v.targetPos) > 0.01);
      const swimMoving = mode === 'swim' && swimState !== null;
      const growMoving = mode === 'grow' && grownCrystals.some((g) => g.age < 1);
      const hasWork = paintedFrames === 0 || needsRender || spinEnabled || dragging || camMoving || virusMoving || swimMoving || growMoving;
      if (!hasWork) {
        if (paintedFrames > 0) container.dataset.splatSettled = '1';
        lastNow = now;
        scheduleNext(100);
        return;
      }

      const dt = Math.min(0.28, Math.max(0.05, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (paintedFrames === 0) {
        yaw = targetYaw;
        pitch = targetPitch;
        zoom = targetZoom;
      } else {
        if (spinEnabled && !dragging) {
          targetYaw += dt * (mode === 'grow' ? 0.24 : 0.34);
        }
        const damp = 1 - Math.exp(-8 * dt);
        yaw += (targetYaw - yaw) * damp;
        pitch += (targetPitch - pitch) * damp;
        zoom += (targetZoom - zoom) * damp;
        if (!spinEnabled && !dragging) {
          if (Math.abs(targetYaw - yaw) <= 0.002) yaw = targetYaw;
          if (Math.abs(targetPitch - pitch) <= 0.002) pitch = targetPitch;
          if (Math.abs(targetZoom - zoom) <= 0.002) zoom = targetZoom;
        }
      }
      updateCameraPose();

      if (mode === 'divide' && virusInstances.length) {
        const n = virusInstances.length;
        const baseScale = n <= 1 ? 1.0 : n === 2 ? 0.64 : n <= 4 ? 0.46 : n <= 8 ? 0.34 : 0.24;
        for (const inst of virusInstances) {
          inst.scaleAge = 1;
          inst.curPos.copy(inst.targetPos);
          inst.pivot.position.copy(inst.curPos);
          inst.pivot.scale.setScalar(baseScale);
          inst.pivot.rotation.y = n > 1 ? inst.phase * 0.15 : 0;
        }
      } else if (mode === 'swim' && bacPivot && swimState) {
        swimState.t += 0.15;
        const wiggle = Math.sin(elapsed * 26) * 0.14;
        const cork = bacBehavior === 'corkscrew' ? elapsed * 5.2 : 0;
        if (swimState.phase === 'dart') {
          const u = Math.min(1, swimState.t / 0.55);
          const ease = u * u * (3 - 2 * u);
          bacPivot.position.copy(swimState.origin).addScaledVector(swimState.dir, ease * 0.92);
          bacPivot.rotation.set(
            wiggle * 0.3 + (bacBehavior === 'corkscrew' ? Math.sin(cork) * 0.12 : 0),
            Math.sin(elapsed * 22) * 0.12,
            Math.atan2(swimState.dir.y, Math.abs(swimState.dir.x) + 0.3) * 0.5 + wiggle + (bacBehavior === 'corkscrew' ? cork * 0.35 : 0)
          );
          if (u >= 1) {
            swimState = {
              phase: 'return',
              t: 0,
              dir: swimState.dir,
              origin: bacPivot.position.clone(),
            };
          }
        } else {
          const u = Math.min(1, swimState.t / 0.95);
          const ease = 1 - Math.pow(1 - u, 3);
          bacPivot.position.lerpVectors(swimState.origin, new THREE.Vector3(0, 0, 0), ease);
          bacPivot.position.y += Math.sin(u * Math.PI) * 0.18;
          bacPivot.rotation.set(wiggle * 0.18 * (1 - ease), Math.sin(elapsed * 16) * 0.08 * (1 - ease), wiggle * (1 - ease) * 0.7);
          if (u >= 1) {
            swimState = null;
            bacPivot.position.set(0, 0, 0);
            bacPivot.rotation.set(0, 0, 0);
          }
        }
      } else if (mode === 'grow') {
        for (const item of grownCrystals) {
          item.age = 1;
          item.group.scale.setScalar(1);
        }
      }

      needsRender = false;
      updating = true;
      container.dataset.splatSettled = '0';
      const skipSpark = mode === 'grow' && paintedFrames > 0 && !camMoving && !spinEnabled && !dragging;

      (async () => {
        try {
          scene.updateMatrixWorld(true);
          camera.updateMatrixWorld(true);
          if (!skipSpark) {
            await spark.update({ scene, camera });
          }
          if (disposed) return;
          renderer.render(scene, camera);
          renderSeq += 1;
          container.dataset.splatFrame = String(renderSeq);
          container.dataset.splatActive = String(spark.activeSplats || 0);
          if (paintedFrames === 0 && spark.activeSplats > 0) {
            paintedFrames = 1;
            container.dataset.splatReady = '1';
            hidePoster();
          }
          const stillMoving = spinEnabled || dragging
            || Math.abs(targetYaw - yaw) > 0.002
            || Math.abs(targetPitch - pitch) > 0.002
            || Math.abs(targetZoom - zoom) > 0.002
            || (mode === 'swim' && swimState !== null);
          container.dataset.splatSettled = (!needsRender && !stillMoving && paintedFrames > 0) ? '1' : '0';
        } catch (err) {
          if (!disposed) console.error('3DGS software update error:', err);
        } finally {
          updating = false;
          if (!disposed) scheduleNext(needsRender ? 60 : 320);
        }
      })();
      return;
    }

    // ---- Hardware GPU path: smooth 60fps animation loop ----
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    if (paintedFrames === 0) {
      yaw = targetYaw;
      pitch = targetPitch;
      zoom = targetZoom;
    } else {
      if (spinEnabled && !dragging) {
        targetYaw += dt * (mode === 'grow' ? 0.24 : 0.34);
      }
      spinVel *= Math.pow(0.08, dt);
      pulseBoost = Math.max(0, pulseBoost - dt * 1.8);
      flashEnergy = Math.max(0, flashEnergy - dt * 2.2);

      const damp = 1 - Math.exp(-10 * dt);
      yaw += (targetYaw - yaw) * damp;
      pitch += (targetPitch - pitch) * damp;
      zoom += (targetZoom - zoom) * damp;
    }

    updateCameraPose();

    if (mode === 'divide' && virusInstances.length) {
      const n = virusInstances.length;
      const baseScale = n <= 1 ? 1.0 : n === 2 ? 0.64 : n <= 4 ? 0.46 : n <= 8 ? 0.34 : 0.24;
      const spreadBoost = 1 + spinVel * 0.24 + flashEnergy * 0.14;
      for (const inst of virusInstances) {
        inst.scaleAge = Math.min(1, inst.scaleAge + dt * 3.0);
        const pop = easeOutBack(inst.scaleAge);
        const breatheAmp = animStyle === 'phage' ? 0.015 : 0.025;
        const breathe = 1 + Math.sin(elapsed * 2.1 + inst.phase) * breatheAmp + pulseBoost * 0.06;
        inst.curPos.lerp(inst.targetPos, 1 - Math.exp(-7 * dt));
        const swayZ = animStyle === 'ribbon' ? Math.sin(elapsed * 2.4 + inst.phase) * 0.08 : 0;
        const bobAmp = animStyle === 'phage' ? 0.032 : 0.025;
        inst.pivot.position.set(
          inst.curPos.x * spreadBoost,
          inst.curPos.y * spreadBoost + Math.sin(elapsed * 1.5 + inst.phase) * bobAmp,
          inst.curPos.z * spreadBoost
        );
        inst.pivot.scale.setScalar(Math.max(0.02, baseScale * pop * breathe));
        inst.pivot.rotation.y = Math.sin(elapsed * 0.8 + inst.phase) * 0.12 + elapsed * (n > 1 ? 0.18 : 0);
        inst.pivot.rotation.z = swayZ;
      }
    } else if (mode === 'swim' && bacPivot) {
      const isCork = bacBehavior === 'corkscrew';
      if (swimState) {
        swimState.t += dt;
        const wiggle = Math.sin(elapsed * (isCork ? 18 : 26)) * (isCork ? 0.16 : 0.14);
        const roll = isCork ? Math.sin(elapsed * 14) * 0.35 : 0;
        if (swimState.phase === 'dart') {
          const u = Math.min(1, swimState.t / 0.55);
          const ease = u * u * (3 - 2 * u);
          bacPivot.position.copy(swimState.origin).addScaledVector(swimState.dir, ease * 0.92);
          bacPivot.rotation.set(wiggle * 0.3 + roll, Math.sin(elapsed * 22) * 0.12, Math.atan2(swimState.dir.y, Math.abs(swimState.dir.x) + 0.3) * 0.5 + wiggle);
          if (u >= 1) {
            swimState = {
              phase: 'return',
              t: 0,
              dir: swimState.dir,
              origin: bacPivot.position.clone(),
            };
          }
        } else {
          const u = Math.min(1, swimState.t / 0.95);
          const ease = 1 - Math.pow(1 - u, 3);
          bacPivot.position.lerpVectors(swimState.origin, new THREE.Vector3(0, 0, 0), ease);
          bacPivot.position.y += Math.sin(u * Math.PI) * 0.18;
          bacPivot.rotation.set((wiggle * 0.18 + roll * 0.5) * (1 - ease), Math.sin(elapsed * 16) * 0.08 * (1 - ease), wiggle * (1 - ease) * 0.7);
          if (u >= 1) swimState = null;
        }
      } else {
        const wag = Math.sin(elapsed * (isCork ? 3.2 : 4.4)) * (0.04 + spinVel * 0.09);
        const idleRoll = isCork ? Math.sin(elapsed * 2.6) * 0.14 : wag * 0.35;
        bacPivot.position.set(0, Math.sin(elapsed * 1.9) * 0.035, 0);
        bacPivot.rotation.set(idleRoll, Math.sin(elapsed * 2.8) * (0.05 + spinVel * 0.12), wag);
      }
    } else if (mode === 'grow') {
      for (const item of grownCrystals) {
        if (item.age < 1) {
          item.age = Math.min(1, item.age + dt * 2.8);
          item.group.scale.setScalar(Math.max(0.01, easeOutBack(item.age)));
        }
      }
      if (crystalMat) {
        crystalMat.emissiveIntensity = 0.14 + flashEnergy * 0.65 + Math.sin(elapsed * 2.4) * 0.03;
      }
    }

    renderer.render(scene, camera);
    renderSeq += 1;
    container.dataset.splatFrame = String(renderSeq);
    container.dataset.splatActive = String(spark.activeSplats || 0);
    needsRender = false;
    if (paintedFrames === 0 && (spark.activeSplats > 0 || now - readyAt > 20000)) {
      paintedFrames = 1;
      container.dataset.splatReady = '1';
      hidePoster();
    }
    container.dataset.splatSettled = paintedFrames > 0 ? '1' : '0';

    scheduleNext(0);
  }

  emitState();
  scheduleNext(0);

  return {
    destroy() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId) { clearTimeout(timerId); timerId = 0; }
      resizeObs.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('dblclick', onDblClick);

      const disposedObjs = new Set();
      const safeDispose = (o) => {
        if (o && !disposedObjs.has(o) && typeof o.dispose === 'function') {
          disposedObjs.add(o);
          try { o.dispose(); } catch {}
        }
      };
      safeDispose(heroVirusNode?.splat);
      for (const inst of virusInstances) safeDispose(inst.splat);
      for (const inst of virusPool) safeDispose(inst.splat);
      orbitRoot.traverse((obj) => {
        if (obj !== orbitRoot && obj.isSplatMesh) safeDispose(obj);
      });
      for (const g of crystalGeos) safeDispose(g);
      safeDispose(crystalMat);
      safeDispose(envRT);
      safeDispose(swarmPacked);
      safeDispose(packed);
      safeDispose(spark);
      renderer.dispose();
      dom.remove();
      loaderEl.remove();
      delete container.dataset.splatReady;
      delete container.dataset.splatActive;
      delete container.dataset.splatFrame;
      delete container.dataset.splatSettled;
      container.classList.remove('is-interactive', 'dragging');
    },
    setAutoSpin(v) {
      spinEnabled = !!v;
      if (spinEnabled) needsRender = true;
    },
    setPresetView(p) {
      spinEnabled = false;
      targetZoom = cfg.initZoom ?? 1.0;
      if (p === 'side') {
        targetYaw = Math.PI / 2;
        targetPitch = 0.06;
      } else if (p === 'top') {
        targetYaw = 0.18;
        targetPitch = 1.12;
      } else if (p === 'bottom') {
        targetYaw = -0.18;
        targetPitch = -0.96;
      } else {
        targetYaw = cfg.initYaw ?? 0;
        targetPitch = cfg.initPitch ?? 0.1;
      }
      needsRender = true;
      container.dataset.splatSettled = '0';
    },
    zoomBy(factor) {
      targetZoom = Math.max(0.55, Math.min(2.15, targetZoom * factor));
      needsRender = true;
      container.dataset.splatSettled = '0';
    },
    resetView,
    getView() {
      return { yaw: targetYaw, pitch: targetPitch, zoom: targetZoom };
    },
    triggerInteract,
    resetInteraction,
    getInteractionState,
  };
}
